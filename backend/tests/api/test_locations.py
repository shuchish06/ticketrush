"""API tests for public location autocomplete."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.schemas.location import LocationOut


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


def test_locations_without_token(client):
    rows = [
        LocationOut(id="loc-1", name="Delhi", kind="city", code=None),
    ]
    with patch("app.api.v1.locations.LocationService.search", return_value=rows):
        response = client.get("/api/v1/locations", params={"q": "del"})
    assert response.status_code == 200
    assert response.json() == [
        {"id": "loc-1", "name": "Delhi", "kind": "city", "code": None}
    ]


def test_locations_ignores_token(client):
    with patch("app.api.v1.locations.LocationService.search", return_value=[]):
        response = client.get(
            "/api/v1/locations",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
    assert response.status_code == 200
    assert response.json() == []


def test_locations_rejects_long_query(client):
    response = client.get("/api/v1/locations", params={"q": "a" * 81})
    assert response.status_code == 422
