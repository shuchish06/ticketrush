"""Unit tests for passenger booking rules, using a fake repository."""

from datetime import datetime, timedelta, timezone

import pytest

from app.exceptions.errors import (
    BadRequestError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.services.booking_service import BookingService


def _when(days: int) -> str:
    moment = datetime.now(timezone.utc) + timedelta(days=days)
    return moment.isoformat()


def _booking(**overrides) -> dict:
    row = {
        "id": "booking-1",
        "user_id": "user-1",
        "trip_id": "trip-1",
        "status": "confirmed",
        "total_price": 349.0,
        "created_at": _when(-2),
        "cancelled_at": None,
        "origin": "Delhi",
        "destination": "Jaipur",
        "departure_time": _when(3),
        "mode": "bus",
        "trip_status": "scheduled",
        "seats": [
            {"seat_number": "1", "passenger_name": "Ada", "status": "booked"},
        ],
    }
    row.update(overrides)
    return row


class FakeBookingRepository:
    def __init__(self, rows=None, create_result=None, cancel_result=None):
        self.rows = list(rows or [])
        self.create_result = create_result
        self.cancel_result = cancel_result
        self.created = []
        self.cancelled = []

    def list_for_user(self, user_id):
        return [row for row in self.rows if row["user_id"] == user_id]

    def get_by_id(self, booking_id):
        for row in self.rows:
            if row["id"] == booking_id:
                return row
        return None

    def create_booking(self, user_id, trip_id, seats):
        self.created.append({"user_id": user_id, "trip_id": trip_id, "seats": seats})
        return self.create_result

    def cancel_booking(self, user_id, booking_id):
        self.cancelled.append((user_id, booking_id))
        return self.cancel_result


def test_duplicate_seat_is_rejected_before_the_repository():
    repo = FakeBookingRepository()
    service = BookingService(repo)
    with pytest.raises(BadRequestError) as caught:
        service.create_booking(
            "user-1",
            "trip-1",
            [
                {"seat_number": "1", "passenger_name": "Ada"},
                {"seat_number": "1", "passenger_name": "Grace"},
            ],
        )
    assert caught.value.code == "DUPLICATE_SEAT"
    assert repo.created == []


def test_taken_seat_books_nothing():
    repo = FakeBookingRepository(create_result={"ok": False, "error": "seat_taken"})
    service = BookingService(repo)
    with pytest.raises(ConflictError) as caught:
        service.create_booking(
            "user-1",
            "trip-1",
            [{"seat_number": "4", "passenger_name": "Ada"}],
        )
    assert caught.value.code == "SEAT_ALREADY_BOOKED"
    assert len(repo.created) == 1


def test_create_maps_trip_errors():
    service = BookingService(
        FakeBookingRepository(create_result={"ok": False, "error": "trip_departed"})
    )
    with pytest.raises(BadRequestError) as caught:
        service.create_booking(
            "user-1",
            "trip-1",
            [{"seat_number": "1", "passenger_name": "Ada"}],
        )
    assert caught.value.code == "TRIP_DEPARTED"

    missing = BookingService(
        FakeBookingRepository(create_result={"ok": False, "error": "trip_not_found"})
    )
    with pytest.raises(NotFoundError) as caught:
        missing.create_booking(
            "user-1",
            "missing",
            [{"seat_number": "1", "passenger_name": "Ada"}],
        )
    assert caught.value.code == "TRIP_NOT_FOUND"


def test_list_filters_states_and_pages():
    rows = [
        _booking(id="soon", departure_time=_when(1)),
        _booking(id="later", departure_time=_when(5)),
        _booking(id="old", departure_time=_when(-4)),
        _booking(id="void", status="cancelled", departure_time=_when(2)),
        _booking(id="other", user_id="user-2"),
    ]
    service = BookingService(FakeBookingRepository(rows))
    upcoming = service.list_mine("user-1", "upcoming", page=1, limit=1)
    assert upcoming.total == 2
    assert [item.id for item in upcoming.items] == ["soon"]
    past = service.list_mine("user-1", "past", page=1, limit=20)
    assert [item.id for item in past.items] == ["old"]
    cancelled = service.list_mine("user-1", "cancelled", page=1, limit=20)
    assert [item.id for item in cancelled.items] == ["void"]


def test_other_passengers_ticket_is_forbidden():
    service = BookingService(FakeBookingRepository([_booking(user_id="user-2")]))
    with pytest.raises(ForbiddenError) as caught:
        service.get_booking("user-1", "booking-1")
    assert caught.value.code == "BOOKING_FORBIDDEN"


def test_missing_ticket_is_not_found():
    service = BookingService(FakeBookingRepository())
    with pytest.raises(NotFoundError) as caught:
        service.get_booking("user-1", "missing")
    assert caught.value.code == "BOOKING_NOT_FOUND"


def test_cancel_after_departure_is_rejected():
    service = BookingService(
        FakeBookingRepository(cancel_result={"ok": False, "error": "departed"})
    )
    with pytest.raises(BadRequestError) as caught:
        service.cancel_booking("user-1", "booking-1")
    assert caught.value.code == "TRIP_DEPARTED"


def test_dashboard_counts_and_next_trip():
    rows = [
        _booking(id="soon", departure_time=_when(1)),
        _booking(id="later", departure_time=_when(4)),
        _booking(id="old", departure_time=_when(-3)),
        _booking(id="void", status="cancelled", departure_time=_when(2)),
    ]
    dashboard = BookingService(FakeBookingRepository(rows)).dashboard("user-1")
    assert dashboard.upcoming_count == 2
    assert dashboard.past_count == 1
    assert dashboard.cancelled_count == 1
    assert dashboard.next_trip.booking_id == "soon"
    assert dashboard.next_trip.seat_numbers == ["1"]
