"""API tests for the /me endpoint."""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from app.schemas.user import UserOut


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
        with TestClient(app, raise_server_exceptions=False) as c:
            yield c


def test_me_without_token_returns_401(client):
    response = client.get("/api/v1/me")
    assert response.status_code == 401
    assert "Authorization header is missing" in response.json()["detail"]


def test_me_with_malformed_header_returns_401(client):
    response = client.get("/api/v1/me", headers={"Authorization": "InvalidFormat token123"})
    assert response.status_code == 401
    assert "Bearer" in response.json()["detail"]


def test_me_with_valid_token_returns_user(client):
    mock_payload = {
        "uid": "user-uuid-1234",
        "email": "passenger@example.com",
        "display_name": "Test User",
    }
    mock_user_out = UserOut(
        uid="user-uuid-1234",
        email="passenger@example.com",
        role="passenger",
        display_name="Test User",
    )

    with (
        patch("app.core.security.verify_token", return_value=mock_payload),
        patch("app.services.user_service.UserService.get_account", return_value=None),
        patch("app.api.v1.me.UserService.get_or_create_user", return_value=mock_user_out),
    ):
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["uid"] == "user-uuid-1234"
        assert body["email"] == "passenger@example.com"
        assert body["role"] == "passenger"
        assert body["display_name"] == "Test User"


def test_me_uses_database_role_not_token_role(client):
    from app.api.deps import get_user_service
    from app.main import app

    class RecordingService:
        def __init__(self):
            self.created_with = None

        def get_account(self, uid):
            return None

        def get_or_create_user(self, uid, email, display_name):
            self.created_with = {
                "uid": uid,
                "email": email,
                "display_name": display_name,
            }
            return UserOut(
                uid=uid,
                email=email,
                role="passenger",
                display_name=display_name or "",
            )

    service = RecordingService()
    app.dependency_overrides[get_user_service] = lambda: service
    try:
        with patch(
            "app.core.security.verify_token",
            return_value={
                "uid": "user-uuid-1234",
                "email": "passenger@example.com",
                "role": "admin",
                "display_name": "Ada",
            },
        ):
            response = client.get(
                "/api/v1/me",
                headers={"Authorization": "Bearer fake.jwt.token"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["role"] == "passenger"
    assert "role" not in service.created_with
    assert service.created_with["display_name"] == "Ada"


def test_me_disabled_user_returns_403(client):
    disabled = UserOut(
        uid="user-uuid-1234",
        email="passenger@example.com",
        role="passenger",
        display_name="Ada",
        is_active=False,
    )
    with (
        patch(
            "app.core.security.verify_token",
            return_value={"uid": "user-uuid-1234", "email": "passenger@example.com"},
        ),
        patch("app.services.user_service.UserService.get_account", return_value=disabled),
    ):
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": "Bearer fake.jwt.token"},
        )
    assert response.status_code == 403
    assert response.json()["code"] == "USER_INACTIVE"

