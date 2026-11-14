"""Admin route rules — no HTTP knowledge, no direct DB calls."""

from datetime import datetime, timezone

from app.core.time import as_utc
from app.exceptions.errors import BadRequestError, ConflictError, NotFoundError
from app.schemas.admin import AdminRoute, AdminRoutePage, RouteDeleteBlocked, RouteDeleteResult


KIND_FOR_MODE = {"bus": "city", "train": "station"}


class AdminRouteService:
    def __init__(self, route_repo, trip_repo, location_repo=None, now=None):
        self.route_repo = route_repo
        self.trip_repo = trip_repo
        self.location_repo = location_repo
        self._now = now or (lambda: datetime.now(timezone.utc))

    def create(self, origin: str, destination: str, distance_km: int, mode: str) -> AdminRoute:
        origin, destination = self._known_places(origin, destination, mode)
        stored = self.route_repo.insert(
            {
                "origin": origin,
                "destination": destination,
                "distance_km": distance_km,
                "mode": mode,
                "is_active": True,
            }
        )
        return _map(stored)

    def list_routes(self, page: int, limit: int) -> AdminRoutePage:
        rows = [row for row in self.route_repo.get_all() if row.get("id")]
        rows.sort(key=lambda row: ((row.get("origin") or "").lower(), str(row["id"])))
        total = len(rows)
        start = (page - 1) * limit
        return AdminRoutePage(
            items=[_map(row) for row in rows[start : start + limit]],
            total=total,
            page=page,
            limit=limit,
        )

    def update(
        self,
        route_id: str,
        origin: str | None,
        destination: str | None,
        distance_km: int | None,
        mode: str | None,
    ) -> AdminRoute:
        current = self.route_repo.get_by_id(route_id)
        if current is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        fields = {}
        if origin is not None:
            fields["origin"] = origin.strip()
        if destination is not None:
            fields["destination"] = destination.strip()
        if distance_km is not None:
            fields["distance_km"] = distance_km
        if mode is not None:
            fields["mode"] = mode
        if not fields:
            raise BadRequestError("No route fields to update.", code="NOTHING_TO_UPDATE")
        next_origin = fields.get("origin", current.get("origin") or "")
        next_destination = fields.get("destination", current.get("destination") or "")
        next_mode = str(fields.get("mode", current.get("mode") or "bus"))
        next_origin, next_destination = self._known_places(
            str(next_origin), str(next_destination), next_mode
        )
        if "origin" in fields:
            fields["origin"] = next_origin
        if "destination" in fields:
            fields["destination"] = next_destination
        stored = self.route_repo.update(route_id, fields)
        if stored is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        return _map(stored)

    def deactivate(self, route_id: str) -> AdminRoute:
        current = self.route_repo.get_by_id(route_id)
        if current is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        if self._has_future_trip(route_id):
            raise ConflictError(
                "This route still has a future trip.",
                code="ROUTE_HAS_FUTURE_TRIPS",
            )
        stored = self.route_repo.update(route_id, {"is_active": False})
        if stored is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        return _map(stored)

    def activate(self, route_id: str) -> AdminRoute:
        current = self.route_repo.get_by_id(route_id)
        if current is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        stored = self.route_repo.update(route_id, {"is_active": True})
        if stored is None:
            raise NotFoundError("Route not found.", code="ROUTE_NOT_FOUND")
        return _map(stored)

    def delete_routes(self, route_ids: list[str]) -> RouteDeleteResult:
        """
        Permanently remove routes that have no trips.

        A route that still has a trip is left in place and reported as blocked.
        """
        deleted: list[str] = []
        blocked: list[RouteDeleteBlocked] = []
        seen: set[str] = set()
        for route_id in route_ids:
            if route_id in seen:
                continue
            seen.add(route_id)
            current = self.route_repo.get_by_id(route_id)
            if current is None:
                blocked.append(
                    RouteDeleteBlocked(
                        id=route_id,
                        detail="Route not found.",
                        code="ROUTE_NOT_FOUND",
                    )
                )
                continue
            if self._has_any_trip(route_id):
                blocked.append(
                    RouteDeleteBlocked(
                        id=route_id,
                        detail="This route still has trips, so it was not deleted.",
                        code="ROUTE_HAS_TRIPS",
                    )
                )
                continue
            if not self.route_repo.delete(route_id):
                blocked.append(
                    RouteDeleteBlocked(
                        id=route_id,
                        detail="Route not found.",
                        code="ROUTE_NOT_FOUND",
                    )
                )
                continue
            deleted.append(route_id)
        return RouteDeleteResult(deleted=deleted, blocked=blocked)

    def _has_future_trip(self, route_id: str) -> bool:
        now = self._now()
        for trip in self.trip_repo.get_all_with_routes():
            if str(trip.get("route_id") or "") != str(route_id):
                continue
            if str(trip.get("status") or "scheduled") == "cancelled":
                continue
            departure = trip.get("departure_time")
            if departure is None:
                continue
            if as_utc(departure) > now:
                return True
        return False

    def _has_any_trip(self, route_id: str) -> bool:
        for trip in self.trip_repo.get_all_with_routes():
            if str(trip.get("route_id") or "") == str(route_id):
                return True
        return False

    def _known_places(self, origin: str, destination: str, mode: str) -> tuple[str, str]:
        """Keep the catalog spelling. A bus route uses cities. A train route uses stations."""
        origin, destination = _places(origin, destination)
        return (
            self._known_place(origin, "Origin", mode),
            self._known_place(destination, "Destination", mode),
        )

    def _known_place(self, name: str, label: str, mode: str) -> str:
        expected = KIND_FOR_MODE.get(mode, "city")
        target = name.strip().lower()
        other_kind = False
        for row in self.location_repo.list_all() if self.location_repo is not None else []:
            if not row.get("is_active", True):
                continue
            stored = (row.get("name") or "").strip()
            if stored.lower() != target:
                continue
            if str(row.get("kind") or "city") == expected:
                return stored
            other_kind = True
        if other_kind:
            place = "city" if expected == "city" else "station"
            vehicle = "bus" if expected == "city" else "train"
            raise BadRequestError(
                f"{label} must be a {place} for a {vehicle} route.",
                code="LOCATION_WRONG_KIND",
            )
        raise BadRequestError(
            f"{label} must be a location that already exists.",
            code="LOCATION_NOT_FOUND",
        )


def _places(origin: str, destination: str) -> tuple[str, str]:
    origin = origin.strip()
    destination = destination.strip()
    if origin.lower() == destination.lower():
        raise BadRequestError(
            "Origin and destination must be different.",
            code="SAME_PLACE",
        )
    return origin, destination


def _map(row: dict) -> AdminRoute:
    return AdminRoute(
        id=str(row["id"]),
        origin=str(row.get("origin") or ""),
        destination=str(row.get("destination") or ""),
        distance_km=int(row.get("distance_km") or 0),
        mode=str(row.get("mode") or "bus"),
        is_active=bool(row.get("is_active", True)),
    )
