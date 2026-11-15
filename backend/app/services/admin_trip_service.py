"""Admin trip rules — no HTTP knowledge, no direct DB calls."""

from datetime import datetime, timezone

from app.core.time import as_utc, isoformat_utc
from app.exceptions.errors import BadRequestError, ConflictError, NotFoundError
from app.schemas.admin import (
    AdminTrip,
    AdminTripPage,
    AdminTripStatusCounts,
    TripCancelResult,
    TripDeleteResult,
    TripPassenger,
    TripPassengerPage,
    TripSummary,
)
from app.services.seat_layout import SeatLayoutError, generate_seats


_CREATE_ERRORS = {
    "route_not_found": (
        NotFoundError,
        "Route not found.",
        "ROUTE_NOT_FOUND",
    ),
    "route_inactive": (
        BadRequestError,
        "This route is inactive.",
        "ROUTE_INACTIVE",
    ),
}


class AdminTripService:
    def __init__(self, trip_repo, booking_repo, now=None):
        self.trip_repo = trip_repo
        self.booking_repo = booking_repo
        self._now = now or (lambda: datetime.now(timezone.utc))

    def create(self, payload) -> AdminTrip:
        departure = as_utc(payload.departure_time)
        arrival = as_utc(payload.arrival_time)
        if arrival <= departure:
            raise BadRequestError(
                "Arrival must be after departure.",
                code="ARRIVAL_BEFORE_DEPARTURE",
            )
        layout = payload.seat_layout.model_dump()
        try:
            seats = generate_seats(payload.vehicle_class.strip(), payload.total_seats, layout)
        except SeatLayoutError as exc:
            raise BadRequestError(
                "Seat layout does not match total_seats.",
                code=exc.code,
            ) from exc
        result = self.trip_repo.create_with_seats(
            {
                "route_id": payload.route_id,
                "mode": payload.mode,
                "vehicle_class": payload.vehicle_class.strip(),
                "departure_time": departure,
                "arrival_time": arrival,
                "price": payload.price,
                "total_seats": payload.total_seats,
                "seat_layout": layout,
            },
            seats,
        )
        if not result.get("ok"):
            error = _CREATE_ERRORS.get(result.get("error"), _CREATE_ERRORS["route_not_found"])
            raise error[0](error[1], code=error[2])
        return _map_trip(result["trip"])

    def list_trips(
        self,
        page: int,
        limit: int,
        mode: str | None,
        status: str | None,
        route_id: str | None,
        on_date,
    ) -> AdminTripPage:
        now_dt = self._now()
        rows = []
        counts = {"all": 0, "scheduled": 0, "departed": 0, "cancelled": 0}
        for raw in self.trip_repo.get_all_with_routes():
            trip = _map_joined(raw, now_dt=now_dt)
            if trip is None:
                continue
            if mode and trip.mode != mode:
                continue
            if route_id and trip.route_id != route_id:
                continue
            if on_date is not None and _departure_date(trip.departure_time) != on_date:
                continue

            counts["all"] += 1
            if trip.status in counts:
                counts[trip.status] += 1

            if status and trip.status != status:
                continue
            rows.append(trip)
        rows.sort(key=lambda trip: (trip.departure_time, trip.id))
        total = len(rows)
        start = (page - 1) * limit
        return AdminTripPage(
            items=rows[start : start + limit],
            total=total,
            page=page,
            limit=limit,
            status_counts=AdminTripStatusCounts(**counts),
        )

    def update(self, trip_id: str, departure, arrival, price) -> AdminTrip:
        current = self.trip_repo.get_by_id_with_route(trip_id)
        if current is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        if str(current.get("status") or "scheduled") == "cancelled":
            raise BadRequestError("This trip is cancelled.", code="TRIP_CANCELLED")
        if departure is None and arrival is None and price is None:
            raise BadRequestError("No trip fields to update.", code="NOTHING_TO_UPDATE")

        next_departure = as_utc(departure) if departure is not None else as_utc(current["departure_time"])
        raw_arrival = arrival if arrival is not None else current.get("arrival_time")
        next_arrival = as_utc(raw_arrival) if raw_arrival is not None else None
        if next_arrival is not None and next_arrival <= next_departure:
            raise BadRequestError(
                "Arrival must be after departure.",
                code="ARRIVAL_BEFORE_DEPARTURE",
            )

        fields = {}
        if departure is not None:
            fields["departure_time"] = next_departure.isoformat()
        if arrival is not None:
            fields["arrival_time"] = next_arrival.isoformat()
        if price is not None:
            fields["price"] = price
        stored = self.trip_repo.update_schedule(trip_id, fields)
        if stored is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        mapped = _map_joined(stored)
        if mapped is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        return mapped

    def cancel(self, trip_id: str) -> TripCancelResult:
        result = self.trip_repo.cancel_with_bookings(trip_id)
        if not result.get("ok"):
            if result.get("error") == "already_cancelled":
                raise BadRequestError("This trip is already cancelled.", code="TRIP_ALREADY_CANCELLED")
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        return TripCancelResult(
            trip_id=trip_id,
            status="cancelled",
            bookings_cancelled=int(result.get("bookings_cancelled") or 0),
        )

    def delete(self, trip_id: str) -> TripDeleteResult:
        """Remove the trip row so the route can be deleted once no trips remain."""
        result = self.trip_repo.delete_permanently(trip_id)
        if not result.get("ok"):
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        return TripDeleteResult(
            trip_id=trip_id,
            bookings_removed=int(result.get("bookings_removed") or 0),
        )

    def summary(self, trip_id: str) -> TripSummary:
        trip = self.trip_repo.get_by_id_with_route(trip_id)
        if trip is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        sold = 0
        revenue = 0.0
        for booking in self.booking_repo.list_for_trip(trip_id):
            if booking.get("status") != "confirmed":
                continue
            held = [
                seat
                for seat in booking.get("seats") or []
                if seat.get("status") == "booked"
            ]
            sold += len(held)
            revenue += float(booking.get("total_price") or 0)
        total = int(trip.get("total_seats") or 0)
        return TripSummary(
            trip_id=str(trip["id"]),
            total_seats=total,
            sold=sold,
            remaining=max(total - sold, 0),
            revenue=round(revenue, 2),
        )

    def get_trip(self, trip_id: str) -> AdminTrip:
        raw = self.trip_repo.get_by_id_with_route(trip_id)
        if raw is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        trip = _map_joined(raw, now_dt=self._now())
        if trip is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        return trip

    def passengers(self, trip_id: str, page: int, limit: int) -> TripPassengerPage:
        trip = self.trip_repo.get_by_id_with_route(trip_id)
        if trip is None:
            raise NotFoundError("Trip not found.", code="TRIP_NOT_FOUND")
        people = []
        for booking in self.booking_repo.list_for_trip(trip_id):
            total_price = float(booking.get("total_price") or 0)
            seats = booking.get("seats") or []
            seat_price = round(total_price / len(seats), 2) if seats else 0.0
            for seat in seats:
                people.append(
                    TripPassenger(
                        booking_id=str(booking["id"]),
                        user_id=str(booking.get("user_id") or ""),
                        passenger_name=str(seat.get("passenger_name") or ""),
                        seat_number=str(seat.get("seat_number") or ""),
                        status=str(booking.get("status") or ""),
                        paid=seat_price,
                    )
                )
        people.sort(key=lambda person: (person.seat_number, person.booking_id))
        total = len(people)
        start = (page - 1) * limit
        return TripPassengerPage(
            items=people[start : start + limit],
            total=total,
            page=page,
            limit=limit,
        )


def _compute_status(row: dict, now_dt: datetime) -> str:
    raw = str(row.get("status") or "scheduled").lower()
    if raw == "cancelled":
        return "cancelled"
    dep = row.get("departure_time")
    if dep:
        try:
            if as_utc(dep) <= now_dt:
                return "departed"
        except Exception:
            pass
    return "scheduled"


def _map_trip(row: dict, now_dt: datetime | None = None) -> AdminTrip:
    layout = row.get("seat_layout") or {}
    if not isinstance(layout, dict):
        layout = {}
    arrival = row.get("arrival_time")
    status = (
        _compute_status(row, now_dt)
        if now_dt is not None
        else str(row.get("status") or "scheduled")
    )
    return AdminTrip(
        id=str(row["id"]),
        route_id=str(row.get("route_id") or ""),
        origin=str(row.get("origin") or ""),
        destination=str(row.get("destination") or ""),
        distance_km=int(row.get("distance_km") or 0),
        mode=str(row.get("mode") or "bus"),
        vehicle_class=str(row.get("vehicle_class") or ""),
        departure_time=isoformat_utc(row["departure_time"]),
        arrival_time=isoformat_utc(arrival) if arrival else None,
        price=float(row.get("price") or 0),
        total_seats=int(row.get("total_seats") or 0),
        seats_booked=int(row.get("seats_booked") or 0),
        status=status,
        seat_layout=layout,
    )


def _map_joined(raw: dict, now_dt: datetime | None = None) -> AdminTrip | None:
    if not raw or not raw.get("id"):
        return None
    route = raw.get("routes") or {}
    if isinstance(route, list):
        route = route[0] if route else {}
    return _map_trip(
        {
            **raw,
            "origin": route.get("origin"),
            "destination": route.get("destination"),
            "distance_km": route.get("distance_km"),
        },
        now_dt=now_dt,
    )


def _departure_date(value: str):
    return as_utc(value).date()
