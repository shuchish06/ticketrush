"""Tests for /api/v1/auth/check-status endpoint."""

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_user_service
from app.main import app


class FakeUserService:
    def __init__(self, statuses: dict):
        self.statuses = statuses

    def check_user_status(self, email: str) -> str:
        return self.statuses.get(email.strip().lower(), "not_found")


@pytest.fixture
def client_with_status_map():
    fake_service = FakeUserService(
        {
            "verified@test.com": "verified",
            "unverified@test.com": "unverified",
        }
    )
    app.dependency_overrides[get_user_service] = lambda: fake_service
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


def test_check_user_status_verified(client_with_status_map):
    res = client_with_status_map.post(
        "/api/v1/auth/check-status",
        json={"email": "verified@test.com"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "verified"
    assert data["message"] == "User already exists, please log in to your account."


def test_check_user_status_unverified(client_with_status_map):
    res = client_with_status_map.post(
        "/api/v1/auth/check-status",
        json={"email": "unverified@test.com"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "unverified"
    assert data["message"] == "Confirmation email already sent, please check your inbox."


def test_check_user_status_not_found(client_with_status_map):
    res = client_with_status_map.post(
        "/api/v1/auth/check-status",
        json={"email": "brandnew@test.com"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "not_found"
    assert data["message"] is None

