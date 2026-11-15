"""API tests for public popular routes."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.schemas.route import PopularRoute


@pytest.fixture
def client():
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

        with TestClient(app, raise_server_exceptions=False) as test_client:
            yield test_client


def test_popular_routes_without_token(client):
    rows = [
        PopularRoute(
            id="route-1",
            origin="Delhi",
            destination="Jaipur",
            distance_km=285,
            mode="bus",
            booking_count=4,
        )
    ]
    with patch("app.api.v1.routes.RouteService.get_popular", return_value=rows):
        response = client.get("/api/v1/routes/popular")
    assert response.status_code == 200
    body = response.json()
    assert body[0]["origin"] == "Delhi"
    assert body[0]["booking_count"] == 4
    assert "user_id" not in body[0]


def test_popular_routes_ignores_token(client):
    with patch("app.api.v1.routes.RouteService.get_popular", return_value=[]):
        response = client.get(
            "/api/v1/routes/popular",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
    assert response.status_code == 200
    assert response.json() == []


def test_list_routes_public_endpoint(client):
    rows = [
        PopularRoute(
            id="route-new",
            origin="Lucknow",
            destination="Delhi",
            distance_km=550,
            mode="bus",
            booking_count=0,
            trip_count=1,
        )
    ]
    with patch("app.api.v1.routes.RouteService.list_routes", return_value=rows):
        response = client.get("/api/v1/routes?mode=bus&limit=20")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["origin"] == "Lucknow"
    assert data[0]["trip_count"] == 1
    assert data[0]["booking_count"] == 0

