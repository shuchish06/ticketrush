"""Admin booking list, cancel, and dashboard totals."""

from datetime import datetime, timezone

from app.core.time import as_utc
from app.exceptions.errors import BadRequestError, NotFoundError
from app.schemas.admin import (
    AdminBooking,
    AdminBookingPage,
    AdminBookingSeat,
    AdminBookingStatusCounts,
    DashboardStats,
)


class AdminBookingService:
    def __init__(self, booking_repo, trip_repo, user_repo, now=None):
        self.booking_repo = booking_repo
        self.trip_repo = trip_repo
        self.user_repo = user_repo
        self._now = now or (lambda: datetime.now(timezone.utc))

    def stats(self) -> DashboardStats:
        """
        Totals across the catalog.

        booking_count is every booking row. seats_sold and revenue count
        confirmed bookings only, so a cancelled ticket does not add revenue.
        """
        trips = [row for row in self.trip_repo.get_all_with_routes() if row.get("id")]
        bookings = self.booking_repo.list_all()
        seats_sold = 0
        revenue = 0.0
        for booking in bookings:
            if booking.get("status") != "confirmed":
                continue
            held = [
                seat
                for seat in booking.get("seats") or []
                if seat.get("status") == "booked"
            ]
            seats_sold += len(held)
            revenue += float(booking.get("total_price") or 0)
        return DashboardStats(
            trip_count=len(trips),
            booking_count=len(bookings),
            seats_sold=seats_sold,
            revenue=round(revenue, 2),
        )

    def list_bookings(
        self,
        page: int,
        limit: int,
        status: str | None,
        trip_id: str | None,
        on_date,
        user: str | None,
    ) -> AdminBookingPage:
        accounts = {
            str(row["id"]): row
            for row in self.user_repo.list_all()
            if row.get("id")
        }
        term = (user or "").strip().lower()
        matched = []
        counts = {"all": 0, "upcoming": 0, "cancelled": 0, "past": 0}
        for row in self.booking_repo.list_all():
            account = accounts.get(row.get("user_id") or "")
            booking = _to_booking(row, account, self._now())
            if trip_id and booking.trip_id != trip_id:
                continue
            if on_date is not None and _day(booking.departure_time) != on_date:
                continue
            if term and not _user_matches(booking, term):
                continue

            counts["all"] += 1
            st = booking.state if booking.state in counts else ("cancelled" if booking.status == "cancelled" else "upcoming")
            if st in counts:
                counts[st] += 1

            if status and booking.status != status and booking.state != status:
                continue
            matched.append(booking)
        matched.sort(key=lambda booking: (booking.departure_time, booking.id))
        total = len(matched)
        start = (page - 1) * limit
        return AdminBookingPage(
            items=matched[start : start + limit],
            total=total,
            page=page,
            limit=limit,
            status_counts=AdminBookingStatusCounts(**counts),
        )

    def cancel(self, booking_id: str) -> AdminBooking:
        """Cancel any passenger's booking. A departed trip does not block this."""
        result = self.booking_repo.cancel_booking("", booking_id, as_admin=True)
        if not result.get("ok"):
            error = result.get("error")
            if error == "already_cancelled":
                raise BadRequestError(
                    "This booking is already cancelled.",
                    code="BOOKING_ALREADY_CANCELLED",
                )
            raise NotFoundError("Booking not found.", code="BOOKING_NOT_FOUND")
        booking = result["booking"]
        account = self.user_repo.get_by_id(booking.get("user_id") or "")
        return _to_booking(booking, account, self._now())


def _to_booking(row: dict, account: dict | None, now: datetime) -> AdminBooking:
    account = account or {}
    return AdminBooking(
        id=str(row["id"]),
        user_id=str(row.get("user_id") or ""),
        email=account.get("email") or "",
        display_name=account.get("display_name") or "",
        trip_id=str(row.get("trip_id") or ""),
        status=row.get("status") or "confirmed",
        state=_state(row, now),
        total_price=float(row.get("total_price") or 0),
        created_at=row.get("created_at") or "",
        origin=row.get("origin") or "",
        destination=row.get("destination") or "",
        departure_time=row.get("departure_time") or "",
        mode=row.get("mode") or "bus",
        seats=[
            AdminBookingSeat(
                seat_number=seat.get("seat_number") or "",
                passenger_name=seat.get("passenger_name") or "",
            )
            for seat in row.get("seats") or []
            if seat.get("seat_number")
        ],
    )


def _state(row: dict, now: datetime) -> str:
    if row.get("status") == "cancelled":
        return "cancelled"
    departure = row.get("departure_time") or ""
    if not departure:
        return "past"
    if as_utc(departure) > now:
        return "upcoming"
    return "past"


def _user_matches(booking: AdminBooking, term: str) -> bool:
    return (
        term in booking.user_id.lower()
        or term in booking.email.lower()
        or term in booking.display_name.lower()
        or any(term in (s.passenger_name or "").lower() for s in booking.seats)
    )


def _day(value: str):
    if not value:
        return None
    return as_utc(value).date()
