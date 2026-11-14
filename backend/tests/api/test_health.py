"""
API tests for the /health endpoint.

These tests do NOT require a real Supabase connection.
get_supabase_client and get_settings are mocked.
"""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def mock_settings():
    settings = MagicMock()
    settings.ENVIRONMENT = "test"
    settings.FRONTEND_ORIGIN = "http://localhost:5173"
    settings.SUPABASE_URL = "https://mock.supabase.co"
    settings.SUPABASE_SERVICE_ROLE_KEY = "mock-service-role-key"
    settings.SUPABASE_JWT_SECRET = None
    return settings


@pytest.fixture
def client(mock_settings):
    """
    Build a TestClient with Supabase + settings mocked out so the app
    never tries to connect to a real database.
    """
    with (
        patch("app.core.config.get_settings", return_value=mock_settings),
        patch("app.core.supabase_client.get_supabase_client", return_value=MagicMock()),
        patch("app.main.get_settings", return_value=mock_settings),
        patch("app.api.v1.health.get_settings", return_value=mock_settings),
    ):
        # Import app AFTER patching to ensure mocks are in place
        from app.main import app

        with TestClient(app, raise_server_exceptions=False) as c:
            yield c


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

def test_root_health_returns_200(client, mock_settings):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "environment" in body


def test_v1_health_returns_200(client, mock_settings):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "environment" in body


def test_health_environment_matches_settings(client, mock_settings):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["environment"] == mock_settings.ENVIRONMENT
