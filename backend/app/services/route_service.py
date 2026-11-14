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
        counts = self._booking_counts_by_route()
        active = [
            row
            for row in self.route_repo.get_all()
            if row.get("is_active", True) and row.get("id")
        ]
        active.sort(
            key=lambda row: (
                -counts.get(str(row["id"]), 0),
                (row.get("origin") or "").lower(),
                (row.get("destination") or "").lower(),
                str(row["id"]),
            )
        )
        return [self._map(row, counts.get(str(row["id"]), 0)) for row in active[:POPULAR_ROUTE_LIMIT]]

    def _booking_counts_by_route(self) -> dict[str, int]:
        trip_to_route = {
            str(row["id"]): str(row["route_id"])
            for row in self.trip_repo.list_id_and_route()
            if row.get("id") and row.get("route_id")
        }
        counts: dict[str, int] = {}
        for trip_id in self.booking_repo.list_confirmed_trip_ids():
            route_id = trip_to_route.get(str(trip_id))
            if route_id is None:
                continue
            counts[route_id] = counts.get(route_id, 0) + 1
        return counts

    def _map(self, row: dict, booking_count: int) -> PopularRoute:
        return PopularRoute(
            id=str(row["id"]),
            origin=str(row.get("origin") or ""),
            destination=str(row.get("destination") or ""),
            distance_km=int(row.get("distance_km") or 0),
            mode=str(row.get("mode") or "bus"),
            booking_count=booking_count,
        )
