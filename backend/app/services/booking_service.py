"""Booking rules — no HTTP knowledge, no direct DB calls."""

from datetime import datetime, timezone

from app.core.time import as_utc
from app.exceptions.errors import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.schemas.booking import (
    BookingOut,
    BookingPage,
    BookingSeatOut,
    DashboardOut,
    NextTripOut,
)


class BookingService:
    def __init__(self, booking_repo):
        self.booking_repo = booking_repo

    def create_booking(self, user_id: str, trip_id: str, seats: list[dict]) -> BookingOut:
        """
        Book 1 to 6 seats for the caller.

        Duplicate seat numbers in one request are rejected before the
        transaction. If any seat is already taken, none of them are booked.
        """
        numbers = [seat["seat_number"] for seat in seats]
        if len(numbers) != len(set(numbers)):
            raise BadRequestError(
                "Each seat can only be requested once.",
                code="DUPLICATE_SEAT",
            )

        result = self.booking_repo.create_booking(user_id, trip_id, seats)
        if not result["ok"]:
            self._raise_create_error(result["error"], trip_id)
        return self._to_out(result["booking"])

    def list_mine(
        self,
        user_id: str,
        status: str | None,
        page: int,
        limit: int,
    ) -> BookingPage:
        """Return the caller's bookings, optionally limited to one state."""
        bookings = [self._to_out(row) for row in self.booking_repo.list_for_user(user_id)]
        if status:
            bookings = [booking for booking in bookings if booking.state == status]
        bookings.sort(key=self._sort_key)

        page = page if page >= 1 else 1
        limit = min(limit if limit >= 1 else 20, 100)
        start = (page - 1) * limit
        return BookingPage(
            items=bookings[start : start + limit],
            total=len(bookings),
            page=page,
            limit=limit,
        )

    def get_booking(self, user_id: str, booking_id: str) -> BookingOut:
        """Return one ticket. Another passenger's ticket is forbidden."""
        row = self.booking_repo.get_by_id(booking_id)
        if row is None:
            raise NotFoundError(
                f"Booking '{booking_id}' not found.",
                code="BOOKING_NOT_FOUND",
            )
        if row["user_id"] != user_id:
            raise ForbiddenError(
                "You can only view your own bookings.",
                code="BOOKING_FORBIDDEN",
            )
        return self._to_out(row)

    def cancel_booking(self, user_id: str, booking_id: str) -> BookingOut:
        """Cancel the caller's booking and free the seats, unless the trip has left."""
        result = self.booking_repo.cancel_booking(user_id, booking_id)
        if not result["ok"]:
            self._raise_cancel_error(result["error"], booking_id)
        return self._to_out(result["booking"])

    def dashboard(self, user_id: str) -> DashboardOut:
        """Counts plus the soonest confirmed trip that has not departed."""
        bookings = [self._to_out(row) for row in self.booking_repo.list_for_user(user_id)]
        upcoming = [booking for booking in bookings if booking.state == "upcoming"]
        past = [booking for booking in bookings if booking.state == "past"]
        cancelled = [booking for booking in bookings if booking.state == "cancelled"]
        upcoming.sort(key=lambda booking: booking.departure_time)
        next_trip = None
        if upcoming:
            first = upcoming[0]
            next_trip = NextTripOut(
                booking_id=first.id,
                trip_id=first.trip_id,
                origin=first.origin,
                destination=first.destination,
                departure_time=first.departure_time,
                mode=first.mode,
                seat_numbers=[seat.seat_number for seat in first.seats],
            )
        return DashboardOut(
            next_trip=next_trip,
            upcoming_count=len(upcoming),
            past_count=len(past),
            cancelled_count=len(cancelled),
        )

    def _raise_create_error(self, error: str, trip_id: str) -> None:
        if error == "trip_not_found":
            raise NotFoundError(f"Trip '{trip_id}' not found.", code="TRIP_NOT_FOUND")
        if error == "trip_cancelled":
            raise BadRequestError("This trip is cancelled.", code="TRIP_CANCELLED")
        if error == "trip_departed":
            raise BadRequestError("This trip has already departed.", code="TRIP_DEPARTED")
        if error == "seat_missing":
            raise BadRequestError(
                "One or more seats are not on this trip.",
                code="SEAT_NOT_ON_TRIP",
            )
        if error == "user_missing":
            raise BadRequestError(
                "Create your profile before booking.",
                code="PROFILE_REQUIRED",
            )
        raise ConflictError(
            "One or more seats are already booked.",
            code="SEAT_ALREADY_BOOKED",
        )

    def _raise_cancel_error(self, error: str, booking_id: str) -> None:
        if error == "not_found":
            raise NotFoundError(
                f"Booking '{booking_id}' not found.",
                code="BOOKING_NOT_FOUND",
            )
        if error == "not_owner":
            raise ForbiddenError(
                "You can only cancel your own bookings.",
                code="BOOKING_FORBIDDEN",
            )
        if error == "already_cancelled":
            raise BadRequestError(
                "This booking is already cancelled.",
                code="BOOKING_ALREADY_CANCELLED",
            )
        raise BadRequestError(
            "This trip has already departed.",
            code="TRIP_DEPARTED",
        )

    def _to_out(self, row: dict) -> BookingOut:
        state = self._state(row)
        return BookingOut(
            id=row["id"],
            trip_id=row["trip_id"],
            status=row["status"],
            state=state,
            total_price=float(row["total_price"]),
            created_at=row["created_at"],
            origin=row.get("origin") or "",
            destination=row.get("destination") or "",
            origin_code=row.get("origin_code") or "",
            destination_code=row.get("destination_code") or "",
            departure_time=row.get("departure_time") or "",
            mode=row.get("mode") or "bus",
            seats=[
                BookingSeatOut(
                    seat_number=seat["seat_number"],
                    passenger_name=seat["passenger_name"],
                )
                for seat in row.get("seats") or []
            ],
        )

    def _state(self, row: dict) -> str:
        if row.get("status") == "cancelled":
            return "cancelled"
        departure = row.get("departure_time") or ""
        if not departure:
            return "past"
        if as_utc(departure) > datetime.now(timezone.utc):
            return "upcoming"
        return "past"

    def _sort_key(self, booking: BookingOut) -> tuple:
        when = _timestamp(booking.departure_time)
        created = _timestamp(booking.created_at)
        if booking.state == "upcoming":
            return (0, when, booking.id)
        if booking.state == "past":
            return (1, -when, booking.id)
        return (2, -created, booking.id)


def _timestamp(value: str) -> float:
    if not value:
        return 0.0
    return as_utc(value).timestamp()
