"""Route business logic — no HTTP knowledge, no direct DB calls."""

from app.schemas.route import PopularRoute

POPULAR_ROUTE_LIMIT = 10


class RouteService:
    def __init__(self, route_repo, trip_repo, booking_repo):
        self.route_repo = route_repo
        self.trip_repo = trip_repo
        self.booking_repo = booking_repo

    def get_popular(self) -> list[PopularRoute]:
        """
        Return up to 10 active routes with the most confirmed bookings.

        Ties break by origin, then destination, then id. A route with no
        bookings is still eligible so the home page is not empty.
        """
        return self.list_routes(limit=POPULAR_ROUTE_LIMIT, sort="popular")

    def list_routes(
        self,
        mode: str | None = None,
        limit: int = 50,
        sort: str = "all",
    ) -> list[PopularRoute]:
        """
        Return active routes for passengers, optionally filtered by mode and sorted.
        Includes booking_count and trip_count.
        """
        booking_counts, trip_counts = self._route_counts()
        active = [
            row
            for row in self.route_repo.get_all()
            if row.get("is_active", True) and row.get("id")
        ]
        if mode:
            target_mode = mode.strip().lower()
            active = [row for row in active if str(row.get("mode") or "bus").lower() == target_mode]

        if sort == "popular":
            active.sort(
                key=lambda row: (
                    -booking_counts.get(str(row["id"]), 0),
                    -trip_counts.get(str(row["id"]), 0),
                    (row.get("origin") or "").lower(),
                    (row.get("destination") or "").lower(),
                    str(row["id"]),
                )
            )
        elif sort in ("recent", "newest"):
            active.sort(
                key=lambda row: (
                    str(row.get("created_at") or ""),
                    str(row["id"]),
                ),
                reverse=True,
            )
        elif sort == "alphabetical":
            active.sort(
                key=lambda row: (
                    (row.get("origin") or "").lower(),
                    (row.get("destination") or "").lower(),
                    str(row["id"]),
                )
            )
        else:
            # Default "all": popular/active routes first, followed by alphabetical
            active.sort(
                key=lambda row: (
                    -booking_counts.get(str(row["id"]), 0),
                    -trip_counts.get(str(row["id"]), 0),
                    (row.get("origin") or "").lower(),
                    (row.get("destination") or "").lower(),
                    str(row["id"]),
                )
            )

        capped = active[:limit] if limit > 0 else active
        return [
            self._map(
                row,
                booking_counts.get(str(row["id"]), 0),
                trip_counts.get(str(row["id"]), 0),
            )
            for row in capped
        ]

    def _route_counts(self) -> tuple[dict[str, int], dict[str, int]]:
        trip_to_route: dict[str, str] = {}
        trip_counts: dict[str, int] = {}
        for row in self.trip_repo.list_id_and_route():
            tid = str(row.get("id") or "")
            rid = str(row.get("route_id") or "")
            if tid and rid:
                trip_to_route[tid] = rid
                trip_counts[rid] = trip_counts.get(rid, 0) + 1

        booking_counts: dict[str, int] = {}
        for trip_id in self.booking_repo.list_confirmed_trip_ids():
            route_id = trip_to_route.get(str(trip_id))
            if route_id is None:
                continue
            booking_counts[route_id] = booking_counts.get(route_id, 0) + 1

        return booking_counts, trip_counts

    def _booking_counts_by_route(self) -> dict[str, int]:
        b_counts, _ = self._route_counts()
        return b_counts

    def _map(self, row: dict, booking_count: int, trip_count: int = 0) -> PopularRoute:
        return PopularRoute(
            id=str(row["id"]),
            origin=str(row.get("origin") or ""),
            destination=str(row.get("destination") or ""),
            distance_km=int(row.get("distance_km") or 0),
            mode=str(row.get("mode") or "bus"),
            booking_count=booking_count,
            trip_count=trip_count,
        )
