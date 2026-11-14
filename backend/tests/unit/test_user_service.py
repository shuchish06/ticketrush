"""Unit tests for profile creation without trusting the access token role."""

from app.services.user_service import UserService


class FakeUserRepository:
    def __init__(self, rows=None):
        self.rows = {row["id"]: dict(row) for row in (rows or [])}

    def get_by_id(self, user_id):
        row = self.rows.get(user_id)
        return dict(row) if row else None

    def insert_if_absent(self, data):
        self.rows.setdefault(data["id"], dict(data))

    def update_email(self, user_id, email):
        self.rows[user_id]["email"] = email
        return dict(self.rows[user_id])


def test_first_login_creates_passenger_and_keeps_display_name():
    repo = FakeUserRepository()
    service = UserService(user_repo=repo)
    created = service.get_or_create_user("user-1", "ada@example.com", "Ada Lovelace")
    assert created.role == "passenger"
    assert created.display_name == "Ada Lovelace"
    assert created.is_active is True

    again = service.get_or_create_user("user-1", "ada@example.com", "Someone Else")
    assert again.role == "passenger"
    assert again.display_name == "Ada Lovelace"


def test_existing_admin_role_and_inactive_flag_are_not_rewritten():
    repo = FakeUserRepository(
        [
            {
                "id": "admin-1",
                "email": "old@example.com",
                "display_name": "Admin",
                "role": "admin",
                "is_active": False,
            }
        ]
    )
    service = UserService(user_repo=repo)
    account = service.get_account("admin-1")
    assert account.role == "admin"
    assert account.is_active is False

    updated = service.get_or_create_user("admin-1", "new@example.com", "Token Name")
    assert updated.role == "admin"
    assert updated.display_name == "Admin"
    assert updated.is_active is False
    assert updated.email == "new@example.com"


def test_profile_update_changes_name_and_phone_only():
    repo = FakeUserRepository(
        [
            {
                "id": "user-1",
                "email": "ada@example.com",
                "display_name": "Ada",
                "phone": None,
                "role": "passenger",
                "is_active": True,
            }
        ]
    )
    repo.updated_fields = None

    def update_profile(user_id, fields):
        repo.updated_fields = dict(fields)
        repo.rows[user_id].update(fields)
        return dict(repo.rows[user_id])

    repo.update_profile = update_profile
    service = UserService(user_repo=repo)
    updated = service.update_profile(
        "user-1",
        "ada@example.com",
        "Ada",
        "Ada Lovelace",
        "+91 90000 00000",
    )
    assert updated.display_name == "Ada Lovelace"
    assert updated.phone == "+91 90000 00000"
    assert updated.role == "passenger"
    assert set(repo.updated_fields) == {"display_name", "phone"}
