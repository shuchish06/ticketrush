"""Trip business logic — no HTTP knowledge, no direct DB calls."""

from app.core.time import isoformat_utc
from app.exceptions.errors import BadRequestError, NotFoundError
from app.schemas.trip import Trip, TripFilters, TripPage


class TripService:
    def __init__(self, trip_repo, route_repo):
        self.trip_repo = trip_repo
        self.route_repo = route_repo

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def get_trips(self, filters: TripFilters) -> TripPage:
        """Return a page of trips filtered by route, date, mode, and price."""
        if (
            filters.min_price is not None
            and filters.max_price is not None
            and filters.min_price > filters.max_price
        ):
            raise BadRequestError(
                "min_price cannot be greater than max_price.",
                code="INVALID_PRICE_RANGE",
            )

        raw = self.trip_repo.get_all_with_routes()
        trips = [self._map_to_trip(d) for d in raw]

        if filters.origin:
            origin_lower = filters.origin.lower()
            trips = [t for t in trips if t.origin.lower() == origin_lower]

        if filters.destination:
            dest_lower = filters.destination.lower()
            trips = [t for t in trips if t.destination.lower() == dest_lower]

        if filters.date:
            trips = [t for t in trips if t.departure_time[:10] == filters.date]

        if filters.mode:
            mode = filters.mode.lower()
            trips = [t for t in trips if t.mode.lower() == mode]

        if filters.min_price is not None:
            trips = [t for t in trips if t.price >= filters.min_price]

        if filters.max_price is not None:
            trips = [t for t in trips if t.price <= filters.max_price]

        sort = filters.sort or "departure_asc"
        trips.sort(key=lambda trip: self._sort_key(trip, sort))

        page = filters.page if filters.page >= 1 else 1
        limit = filters.limit if filters.limit >= 1 else 20
        limit = min(limit, 100)
        start = (page - 1) * limit
        return TripPage(
            items=trips[start : start + limit],
            total=len(trips),
            page=page,
            limit=limit,
        )

    def get_trip(self, trip_id: str) -> Trip:
        """Return a single trip by id. Raises NotFoundError if not found."""
        data = self.trip_repo.get_by_id_with_route(trip_id)
        if data is None:
            raise NotFoundError(f"Trip '{trip_id}' not found.")
        return self._map_to_trip(data)

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _sort_key(self, trip: Trip, sort: str) -> tuple:
        """Stable ordering. Price and mode sorts keep earlier departures first."""
        mode_rank = 0 if trip.mode.lower() == "bus" else 1
        if sort == "price_asc":
            return (trip.price, trip.departure_time, trip.id)
        if sort == "price_desc":
            return (-trip.price, trip.departure_time, trip.id)
        if sort == "mode_asc":
            return (mode_rank, trip.departure_time, trip.id)
        if sort == "mode_desc":
            return (-mode_rank, trip.departure_time, trip.id)
        return (trip.departure_time, trip.id)

    def _map_to_trip(self, data: dict) -> Trip:
        """Map a Supabase join result (routes embedded as data['routes']) to Trip schema."""
        route = data.get("routes") or {}
        return Trip(
            id=data["id"],
            route_id=data["route_id"],
            origin=route.get("origin", ""),
            destination=route.get("destination", ""),
            distance_km=route.get("distance_km", 0),
            departure_time=data["departure_time"],
            arrival_time=isoformat_utc(data.get("arrival_time")),
            price=float(data["price"]),
            total_seats=data["total_seats"],
            seats_booked=data.get("seats_booked", 0),
            mode=data.get("mode") or route.get("mode") or "bus",
        )
