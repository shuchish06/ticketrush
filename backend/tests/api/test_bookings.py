"""API tests for passenger profile updates and bookings."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.schemas.user import UserOut

TRIP_ID = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
USER_ID = "user-uuid-1234"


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


def _account(role="passenger", active=True):
    return UserOut(
        uid=USER_ID,
        email="passenger@example.com",
        role=role,
        display_name="Ada",
        phone=None,
        is_active=active,
    )


def _auth(role="passenger", active=True):
    return (
        patch(
            "app.core.security.verify_token",
            return_value={
                "uid": USER_ID,
                "email": "passenger@example.com",
                "display_name": "Ada",
            },
        ),
        patch(
            "app.services.user_service.UserService.get_account",
            return_value=_account(role, active),
        ),
        patch(
            "app.services.user_service.UserService.get_or_create_user",
            return_value=_account(role, active),
        ),
    )


def test_bookings_require_a_token(client):
    assert client.post("/api/v1/bookings", json={}).status_code == 401
    assert client.get("/api/v1/bookings/me").status_code == 401
    assert client.get(f"/api/v1/bookings/{TRIP_ID}").status_code == 401
    assert client.delete(f"/api/v1/bookings/{TRIP_ID}").status_code == 401
    assert client.patch("/api/v1/me", json={"display_name": "Ada"}).status_code == 401
    assert client.get("/api/v1/me/dashboard").status_code == 401


def test_admin_cannot_use_passenger_routes(client):
    token, account, created = _auth(role="admin")
    with token, account, created:
        headers = {"Authorization": "Bearer fake.jwt.token"}
        assert client.get("/api/v1/bookings/me", headers=headers).status_code == 403
        profile = client.patch(
            "/api/v1/me",
            json={"display_name": "Ada"},
            headers=headers,
        )
    assert profile.status_code == 403
    assert profile.json()["code"] == "PASSENGER_REQUIRED"


def test_disabled_passenger_is_forbidden(client):
    token, account, created = _auth(active=False)
    with token, account, created:
        response = client.get(
            "/api/v1/me/dashboard",
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 403
    assert response.json()["code"] == "USER_INACTIVE"


def test_patch_me_updates_name_and_phone(client):
    updated = _account()
    updated.display_name = "Ada Lovelace"
    updated.phone = "+91 99999 00000"
    token, account, created = _auth()
    with (
        token,
        account,
        created,
        patch(
            "app.services.user_service.UserService.update_profile",
            return_value=updated,
        ) as update_profile,
    ):
        response = client.patch(
            "/api/v1/me",
            json={"display_name": "Ada Lovelace", "phone": "+91 99999 00000"},
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 200
    body = response.json()
    assert body["display_name"] == "Ada Lovelace"
    assert body["phone"] == "+91 99999 00000"
    assert body["role"] == "passenger"
    assert "role" not in update_profile.call_args.kwargs or update_profile.call_args.kwargs.get("display_name") == "Ada Lovelace"


def test_patch_me_rejects_role_and_email(client):
    token, account, created = _auth()
    with token, account, created:
        response = client.patch(
            "/api/v1/me",
            json={"display_name": "Ada", "role": "admin", "email": "other@example.com"},
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 422


def test_create_booking_conflict_and_duplicate(client):
    token, account, created = _auth()
    payload = {
        "trip_id": TRIP_ID,
        "seats": [{"seat_number": "1", "passenger_name": "Ada"}],
    }
    with (
        token,
        account,
        created,
        patch(
            "app.api.v1.bookings.BookingRepository.create_booking",
            return_value={"ok": False, "error": "seat_taken"},
        ),
    ):
        conflict = client.post(
            "/api/v1/bookings",
            json=payload,
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert conflict.status_code == 409
    assert conflict.json()["code"] == "SEAT_ALREADY_BOOKED"

    duplicate = {
        "trip_id": TRIP_ID,
        "seats": [
            {"seat_number": "1", "passenger_name": "Ada"},
            {"seat_number": "1", "passenger_name": "Grace"},
        ],
    }
    with token, account, created:
        response = client.post(
            "/api/v1/bookings",
            json=duplicate,
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 400
    assert response.json()["code"] == "DUPLICATE_SEAT"


def test_my_bookings_and_ticket_access(client):
    from datetime import datetime, timedelta, timezone

    departure = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    row = {
        "id": "booking-1",
        "user_id": USER_ID,
        "trip_id": TRIP_ID,
        "status": "confirmed",
        "total_price": 199.0,
        "created_at": "2026-11-01T00:00:00+00:00",
        "cancelled_at": None,
        "origin": "Mumbai",
        "destination": "Pune",
        "departure_time": departure,
        "mode": "bus",
        "trip_status": "scheduled",
        "seats": [{"seat_number": "12", "passenger_name": "Ada", "status": "booked"}],
    }
    token, account, created = _auth()
    with (
        token,
        account,
        created,
        patch("app.api.v1.bookings.BookingRepository.list_for_user", return_value=[row]),
        patch("app.api.v1.bookings.BookingRepository.get_by_id", return_value=row),
        patch("app.api.v1.me.BookingRepository.list_for_user", return_value=[row]),
    ):
        headers = {"Authorization": "Bearer fake.jwt.token"}
        listed = client.get("/api/v1/bookings/me?status=upcoming", headers=headers)
        ticket = client.get("/api/v1/bookings/booking-1", headers=headers)
        dashboard = client.get("/api/v1/me/dashboard", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["state"] == "upcoming"
    assert "user_id" not in listed.json()["items"][0]
    assert ticket.status_code == 200
    assert ticket.json()["seats"][0]["passenger_name"] == "Ada"
    assert dashboard.status_code == 200
    assert dashboard.json()["upcoming_count"] == 1
    assert dashboard.json()["next_trip"]["booking_id"] == "booking-1"
