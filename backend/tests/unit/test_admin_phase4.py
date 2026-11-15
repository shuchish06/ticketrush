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


def test_booking_search_matches_passenger_name_in_seats():
    users = FakeUsers([
        {"id": "user-1", "email": "user@example.com", "display_name": "Booker Account", "role": "passenger", "is_active": True}
    ])
    booking = _booking(
        seats=[
            {"seat_number": "1A", "passenger_name": "Rahul Sharma", "status": "booked"},
            {"seat_number": "1B", "passenger_name": "Priya Singh", "status": "booked"},
        ]
    )
    service = AdminBookingService(FakeBookings([booking]), FakeTrips(), users, now=lambda: NOW)
    page = service.list_bookings(1, 20, None, None, None, "rahul")
    assert page.total == 1
    assert page.items[0].seats[0].passenger_name == "Rahul Sharma"


def test_list_bookings_status_counts():
    users = FakeUsers([
        {"id": "u1", "email": "u1@test.com", "display_name": "U1", "role": "passenger", "is_active": True}
    ])
    bookings = [
        # Upcoming booking
        _booking(id="b1", departure_time="2026-07-01T10:00:00+00:00", status="confirmed"),
        # Cancelled booking
        _booking(id="b2", departure_time="2026-07-01T10:00:00+00:00", status="cancelled"),
        # Past booking
        _booking(id="b3", departure_time="2026-05-01T10:00:00+00:00", status="confirmed"),
    ]
    service = AdminBookingService(FakeBookings(bookings), FakeTrips(), users, now=lambda: NOW)

    # 1. Fetch all
    page = service.list_bookings(1, 20, None, None, None, None)
    assert page.total == 3
    assert page.status_counts.all == 3
    assert page.status_counts.upcoming == 1
    assert page.status_counts.cancelled == 1
    assert page.status_counts.past == 1

    # 2. Filter by upcoming: total is 1, but status_counts reflects all
    upcoming_page = service.list_bookings(1, 20, "upcoming", None, None, None)
    assert upcoming_page.total == 1
    assert upcoming_page.items[0].id == "b1"
    assert upcoming_page.status_counts.all == 3
    assert upcoming_page.status_counts.upcoming == 1
    assert upcoming_page.status_counts.cancelled == 1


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


def test_list_users_role_status_and_counts():
    users = FakeUsers([
        {"id": "u1", "email": "a@test.com", "display_name": "Alice", "role": "admin", "is_active": True},
        {"id": "u2", "email": "b@test.com", "display_name": "Bob", "role": "admin", "is_active": True},
        {"id": "u3", "email": "c@test.com", "display_name": "Charlie", "role": "passenger", "is_active": True},
        {"id": "u4", "email": "d@test.com", "display_name": "David", "role": "passenger", "is_active": True},
        {"id": "u5", "email": "e@test.com", "display_name": "Eve", "role": "passenger", "is_active": False},
    ])
    service = AdminUserService(users)

    # 1. Fetch all
    page = service.list_users(q=None, role=None, status=None, page=1, limit=20)
    assert page.total == 5
    assert page.status_counts.all == 5
    assert page.status_counts.active == 4
    assert page.status_counts.admins == 2
    assert page.status_counts.disabled == 1

    # 2. Filter by status="disabled"
    disabled_page = service.list_users(q=None, role=None, status="disabled", page=1, limit=20)
    assert disabled_page.total == 1
    assert disabled_page.items[0].email == "e@test.com"
    # Status counts still reflect global numbers
    assert disabled_page.status_counts.all == 5
    assert disabled_page.status_counts.active == 4
    assert disabled_page.status_counts.admins == 2
    assert disabled_page.status_counts.disabled == 1

    # 3. Filter by role="admin"
    admins_page = service.list_users(q=None, role="admin", status=None, page=1, limit=20)
    assert admins_page.total == 2
    assert {u.email for u in admins_page.items} == {"a@test.com", "b@test.com"}

