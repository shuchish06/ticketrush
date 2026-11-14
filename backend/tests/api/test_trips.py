"""API tests for the /trips endpoints using mocked repositories."""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.schemas.trip import Trip, TripPage


@pytest.fixture
def mock_trip():
    return Trip(
        id="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
        route_id="b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
        origin="Delhi",
        destination="Jaipur",
        distance_km=285,
        departure_time="2026-11-15T08:00:00+00:00",
        price=349.00,
        total_seats=45,
        seats_booked=0,
    )


@pytest.fixture
def client(mock_trip):
    mock_settings = MagicMock()
    mock_settings.ENVIRONMENT = "test"
    mock_settings.FRONTEND_ORIGIN = "http://localhost:5173"
    mock_settings.SUPABASE_URL = "https://mock.supabase.co"
    mock_settings.SUPABASE_SERVICE_ROLE_KEY = "mock-key"
    mock_settings.SUPABASE_JWT_SECRET = None

    with (
        patch("app.core.config.get_settings", return_value=mock_settings),
        patch("app.core.supabase_client.get_supabase_client", return_value=MagicMock()),
        patch("app.main.get_settings", return_value=mock_settings),
    ):
        from app.main import app
        with TestClient(app, raise_server_exceptions=False) as c:
            yield c


def test_list_trips_empty(client):
    page = TripPage(items=[], total=0, page=1, limit=20)
    with patch("app.api.v1.trips.TripService.get_trips", return_value=page):
        response = client.get("/api/v1/trips")
        assert response.status_code == 200
        assert response.json() == {"items": [], "total": 0, "page": 1, "limit": 20}


def test_list_trips_returns_data(client, mock_trip):
    page = TripPage(items=[mock_trip], total=1, page=1, limit=20)
    with patch("app.api.v1.trips.TripService.get_trips", return_value=page):
        response = client.get("/api/v1/trips")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 1
        assert data["items"][0]["origin"] == "Delhi"
        assert data["items"][0]["destination"] == "Jaipur"
        assert data["items"][0]["price"] == 349.00


def test_list_trips_rejects_inverted_price_range(client):
    response = client.get("/api/v1/trips", params={"min_price": 500, "max_price": 100})
    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_PRICE_RANGE"


def test_list_trips_rejects_unknown_sort(client):
    response = client.get("/api/v1/trips", params={"sort": "name"})
    assert response.status_code == 422


def test_get_trip_found(client, mock_trip):
    with patch("app.api.v1.trips.TripService.get_trip", return_value=mock_trip):
        response = client.get(f"/api/v1/trips/{mock_trip.id}")
        assert response.status_code == 200
        assert response.json()["id"] == mock_trip.id


def test_get_trip_not_found(client):
    from app.exceptions.errors import NotFoundError
    with patch("app.api.v1.trips.TripService.get_trip", side_effect=NotFoundError("Trip 'bad-id' not found.")):
        response = client.get("/api/v1/trips/bad-id")
        assert response.status_code == 404
        assert response.json() == {"detail": "Trip 'bad-id' not found."}


def test_trip_seats_without_token(client):
    from app.schemas.seat import SeatMap, SeatSnapshot

    seat_map = SeatMap(
        trip_id="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
        seats=[
            SeatSnapshot(seat_number="1", status="free", vehicle_class="seater", coach=None),
            SeatSnapshot(seat_number="2", status="booked", vehicle_class="seater", coach="S1"),
        ],
    )
    with patch("app.api.v1.trips.SeatService.get_seat_map", return_value=seat_map):
        response = client.get(f"/api/v1/trips/{seat_map.trip_id}/seats")
    assert response.status_code == 200
    body = response.json()
    assert body["trip_id"] == seat_map.trip_id
    assert body["seats"][0]["status"] == "free"
    assert body["seats"][1]["status"] == "booked"
    assert "passenger_name" not in body["seats"][1]
    assert "user_id" not in body["seats"][1]


def test_trip_seats_ignores_token(client):
    from app.schemas.seat import SeatMap

    seat_map = SeatMap(trip_id="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d", seats=[])
    with patch("app.api.v1.trips.SeatService.get_seat_map", return_value=seat_map):
        response = client.get(
            f"/api/v1/trips/{seat_map.trip_id}/seats",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
    assert response.status_code == 200
    assert response.json()["seats"] == []


def test_trip_seats_not_found(client):
    from app.exceptions.errors import NotFoundError

    with patch(
        "app.api.v1.trips.SeatService.get_seat_map",
        side_effect=NotFoundError("Trip 'missing' not found.", code="TRIP_NOT_FOUND"),
    ):
        response = client.get("/api/v1/trips/missing/seats")
    assert response.status_code == 404
    assert response.json() == {
        "detail": "Trip 'missing' not found.",
        "code": "TRIP_NOT_FOUND",
    }

