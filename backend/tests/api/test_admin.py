"""Admin endpoints: no token, wrong role, and a valid admin token."""

from contextlib import contextmanager
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.schemas.admin import (
    AdminRoute,
    AdminRoutePage,
    AdminTrip,
    DashboardStats,
    TripCancelResult,
)
from app.schemas.location import LocationOut
from app.schemas.user import UserOut

USER_ID = "user-uuid-1234"
ROUTE = AdminRoute(
    id="route-1",
    origin="Delhi",
    destination="Agra",
    distance_km=200,
    mode="bus",
    is_active=True,
)
TRIP = AdminTrip(
    id="trip-1",
    route_id="route-1",
    origin="Delhi",
    destination="Agra",
    distance_km=200,
    mode="bus",
    vehicle_class="seater",
    departure_time="2026-07-01T10:00:00+00:00",
    arrival_time="2026-07-01T16:00:00+00:00",
    price=499,
    total_seats=4,
    seats_booked=0,
    status="scheduled",
    seat_layout={"pattern": "2+2", "rows": 1},
)


@pytest.fixture
def client():
    mock_settings = MagicMock()
    mock_settings.ENVIRONMENT = "test"
    mock_settings.FRONTEND_ORIGIN = "http://localhost:5173"
    mock_settings.SUPABASE_URL = "https://mock.supabase.co"
    mock_settings.SUPABASE_SERVICE_ROLE_KEY = "mock-key"
    mock_settings.SUPABASE_JWT_SECRET = None
    mock_settings.DATABASE_URL = ""

    with (
        patch("app.core.config.get_settings", return_value=mock_settings),
        patch("app.core.supabase_client.get_supabase_client", return_value=MagicMock()),
        patch("app.main.get_settings", return_value=mock_settings),
    ):
        from app.main import app

        with TestClient(app, raise_server_exceptions=False) as test_client:
            yield test_client


def _account(role):
    return UserOut(
        uid=USER_ID,
        email="admin@example.com",
        role=role,
        display_name="Ada",
        phone=None,
        is_active=True,
    )


@contextmanager
def _auth(role):
    with (
        patch(
            "app.core.security.verify_token",
            return_value={"uid": USER_ID, "email": "admin@example.com", "display_name": "Ada"},
        ),
        patch(
            "app.services.user_service.UserService.get_account",
            return_value=_account(role),
        ),
    ):
        yield


def test_admin_routes_require_a_token(client):
    assert client.get("/api/v1/admin/routes").status_code == 401
    assert client.get("/api/v1/admin/trips").status_code == 401
    assert client.post("/api/v1/admin/locations", json={"name": "Agra"}).status_code == 401


def test_passenger_cannot_use_admin_routes(client):
    with _auth("passenger"):
        headers = {"Authorization": "Bearer fake.jwt.token"}
        response = client.get("/api/v1/admin/trips", headers=headers)
    assert response.status_code == 403
    assert response.json()["code"] == "ADMIN_REQUIRED"


def test_admin_can_add_a_location_and_list_routes(client):
    locations = MagicMock()
    locations.create.return_value = LocationOut(id="loc-1", name="Agra", kind="city", code=None)
    routes = MagicMock()
    routes.list_routes.return_value = AdminRoutePage(items=[ROUTE], total=1, page=1, limit=20)
    with (
        _auth("admin"),
        patch("app.api.v1.admin._location_service", return_value=locations),
        patch("app.api.v1.admin._route_service", return_value=routes),
    ):
        headers = {"Authorization": "Bearer fake.jwt.token"}
        created = client.post(
            "/api/v1/admin/locations",
            json={"name": "Agra", "kind": "city"},
            headers=headers,
        )
        listed = client.get("/api/v1/admin/routes", headers=headers)
    assert created.status_code == 201
    assert created.json()["name"] == "Agra"
    assert listed.status_code == 200
    assert listed.json()["total"] == 1


def test_admin_can_create_and_cancel_a_trip(client):
    trips = MagicMock()
    trips.create.return_value = TRIP
    trips.cancel.return_value = TripCancelResult(
        trip_id="trip-1", status="cancelled", bookings_cancelled=1
    )
    with _auth("admin"), patch("app.api.v1.admin._trip_service", return_value=trips):
        headers = {"Authorization": "Bearer fake.jwt.token"}
        created = client.post(
            "/api/v1/admin/trips",
            json={
                "route_id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
                "mode": "bus",
                "vehicle_class": "seater",
                "departure_time": "2026-07-01T10:00:00Z",
                "arrival_time": "2026-07-01T16:00:00Z",
                "price": 499,
                "total_seats": 4,
                "seat_layout": {"pattern": "2+2", "rows": 1},
            },
            headers=headers,
        )
        cancelled = client.post("/api/v1/admin/trips/trip-1/cancel", headers=headers)
    assert created.status_code == 201
    assert created.json()["seats_booked"] == 0
    assert cancelled.status_code == 200
    assert cancelled.json()["bookings_cancelled"] == 1


def test_admin_dashboard_and_role_change(client):
    bookings = MagicMock()
    bookings.stats.return_value = DashboardStats(
        trip_count=2, booking_count=3, seats_sold=4, revenue=800
    )
    users = MagicMock()
    users.set_role.return_value = UserOut(
        uid="user-2",
        email="ada@example.com",
        role="admin",
        display_name="Ada",
        phone=None,
        is_active=True,
    )
    with (
        _auth("admin"),
        patch("app.api.v1.admin._booking_service", return_value=bookings),
        patch("app.api.v1.admin._user_service", return_value=users),
    ):
        headers = {"Authorization": "Bearer fake.jwt.token"}
        stats = client.get("/api/v1/admin/dashboard/stats", headers=headers)
        role = client.post(
            "/api/v1/admin/users/user-2/role",
            json={"role": "admin"},
            headers=headers,
        )
    assert stats.status_code == 200
    assert stats.json()["seats_sold"] == 4
    assert role.status_code == 200
    assert role.json()["role"] == "admin"
    users.set_role.assert_called_once_with(USER_ID, "user-2", "admin")


def test_disabled_admin_is_rejected(client):
    with (
        patch(
            "app.core.security.verify_token",
            return_value={"uid": USER_ID, "email": "admin@example.com", "display_name": "Ada"},
        ),
        patch(
            "app.services.user_service.UserService.get_account",
            return_value=_account("admin").model_copy(update={"is_active": False}),
        ),
    ):
        response = client.get(
            "/api/v1/admin/dashboard/stats",
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 403
    assert response.json()["code"] == "USER_INACTIVE"
