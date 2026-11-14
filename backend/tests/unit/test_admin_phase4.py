"""Admin dashboard, booking, and user rules with fake repositories."""

from datetime import datetime, timezone

import pytest

from app.exceptions.errors import ForbiddenError
from app.services.admin_booking_service import AdminBookingService
from app.services.admin_user_service import AdminUserService


NOW = datetime(2026, 6, 1, tzinfo=timezone.utc)
ADMIN_ID = "admin-1"


class FakeUsers:
    def __init__(self, rows):
        self.rows = {row["id"]: dict(row) for row in rows}
        self.roles = []
        self.statuses = []

    def list_all(self):
        return list(self.rows.values())

    def get_by_id(self, user_id):
        return self.rows.get(user_id)

    def update_role(self, user_id, role):
        self.roles.append((user_id, role))
        self.rows[user_id]["role"] = role
        return self.rows[user_id]

    def update_status(self, user_id, is_active):
        self.statuses.append((user_id, is_active))
        self.rows[user_id]["is_active"] = is_active
        return self.rows[user_id]


class FakeBookings:
    def __init__(self, rows):
        self.rows = rows
        self.cancelled = None

    def list_all(self):
        return self.rows

    def cancel_booking(self, user_id, booking_id, *, as_admin=False):
        self.cancelled = (user_id, booking_id, as_admin)
        row = dict(self.rows[0])
        row["status"] = "cancelled"
        return {"ok": True, "booking": row}


class FakeTrips:
    def get_all_with_routes(self):
        return [{"id": "trip-1"}, {"id": "trip-2"}]


def _booking(**overrides):
    row = {
        "id": "book-1",
        "user_id": "user-1",
        "trip_id": "trip-1",
        "status": "confirmed",
        "total_price": 500,
        "created_at": "2026-05-01T00:00:00+00:00",
        "departure_time": "2026-07-01T10:00:00+00:00",
        "origin": "Delhi",
        "destination": "Agra",
        "mode": "bus",
        "seats": [
            {"seat_number": "1A", "passenger_name": "Ada", "status": "booked"},
            {"seat_number": "1B", "passenger_name": "Bea", "status": "booked"},
        ],
    }
    row.update(overrides)
    return row


def test_stats_skip_cancelled_revenue():
    bookings = FakeBookings([
        _booking(),
        _booking(id="book-2", status="cancelled", total_price=900, seats=[
            {"seat_number": "2A", "passenger_name": "Cy", "status": "cancelled"}
        ]),
    ])
    stats = AdminBookingService(bookings, FakeTrips(), FakeUsers([])).stats()
    assert stats.trip_count == 2
    assert stats.booking_count == 2
    assert stats.seats_sold == 2
    assert stats.revenue == 500


def test_booking_search_matches_email():
    users = FakeUsers([
        {"id": "user-1", "email": "ada@example.com", "display_name": "Ada", "role": "passenger", "is_active": True}
    ])
    service = AdminBookingService(FakeBookings([_booking()]), FakeTrips(), users, now=lambda: NOW)
    page = service.list_bookings(1, 20, None, None, None, "ada@")
    assert page.total == 1
    assert page.items[0].email == "ada@example.com"
    empty = service.list_bookings(1, 20, "past", None, None, None)
    assert empty.total == 0


def test_admin_cancel_ignores_ownership():
    bookings = FakeBookings([_booking()])
    users = FakeUsers([
        {"id": "user-1", "email": "ada@example.com", "display_name": "Ada", "role": "passenger", "is_active": True}
    ])
    result = AdminBookingService(bookings, FakeTrips(), users, now=lambda: NOW).cancel("book-1")
    assert bookings.cancelled == ("", "book-1", True)
    assert result.status == "cancelled"


def test_admin_cannot_remove_own_role():
    users = FakeUsers([
        {"id": ADMIN_ID, "email": "admin@example.com", "display_name": "Admin", "role": "admin", "is_active": True}
    ])
    service = AdminUserService(users)
    with pytest.raises(ForbiddenError) as caught:
        service.set_role(ADMIN_ID, ADMIN_ID, "passenger")
    assert caught.value.code == "CANNOT_DEMOTE_SELF"
    assert users.roles == []


def test_admin_can_change_another_users_role_and_status():
    users = FakeUsers([
        {"id": "user-1", "email": "ada@example.com", "display_name": "Ada", "role": "passenger", "is_active": True}
    ])
    service = AdminUserService(users)
    promoted = service.set_role(ADMIN_ID, "user-1", "admin")
    disabled = service.set_status("user-1", False)
    assert promoted.role == "admin"
    assert disabled.is_active is False
    assert users.roles == [("user-1", "admin")]
