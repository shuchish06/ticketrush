"""User business logic — no HTTP knowledge, no direct DB calls."""

from app.exceptions.errors import YatraGoError
from app.schemas.user import UserOut


class UserService:
    def __init__(self, user_repo):
        self.user_repo = user_repo

    def get_account(self, uid: str) -> UserOut | None:
        """Return the stored profile, or None when this user has never signed in."""
        row = self.user_repo.get_by_id(uid)
        if row is None:
            return None
        return self._to_out(row)

    def get_or_create_user(
        self,
        uid: str,
        email: str,
        display_name: str | None,
    ) -> UserOut:
        """
        Create a passenger profile on first login.

        Role, display_name, and is_active already stored on the row are kept.
        The access token is not a source for those fields. Email is refreshed
        from the token because that address is owned by the auth provider.
        """
        existing = self.user_repo.get_by_id(uid)
        if existing is None:
            self.user_repo.insert_if_absent(
                {
                    "id": uid,
                    "email": email,
                    "display_name": display_name or "",
                    "role": "passenger",
                }
            )
            existing = self.user_repo.get_by_id(uid)
            if existing is None:
                raise YatraGoError("Could not create the user profile.")
        elif email and existing.get("email") != email:
            existing = self.user_repo.update_email(uid, email)
        return self._to_out(existing)

    def update_profile(
        self,
        uid: str,
        email: str,
        current_display_name: str | None,
        display_name: str | None,
        phone: str | None,
    ) -> UserOut:
        """
        Change the passenger's name and phone.

        Role, email, and is_active are never written here. The profile row is
        created first when this is the user's first authenticated call.
        """
        self.get_or_create_user(uid, email, current_display_name)
        fields: dict = {}
        if display_name is not None:
            fields["display_name"] = display_name
        if phone is not None:
            fields["phone"] = phone
        if not fields:
            account = self.get_account(uid)
            if account is None:
                raise YatraGoError("Could not load the user profile.")
            return account
        return self._to_out(self.user_repo.update_profile(uid, fields))

    def check_user_status(self, email: str) -> str:
        """
        Check if an email is registered and verified.
        Returns 'verified', 'unverified', or 'not_found'.
        """
        return self.user_repo.check_auth_user_status(email)

    def _to_out(self, row: dict) -> UserOut:
        active = row.get("is_active", True)
        if active is None:
            active = True
        return UserOut(
            uid=row["id"],
            email=row.get("email") or "",
            role=row.get("role") or "passenger",
            display_name=row.get("display_name") or "",
            phone=row.get("phone") or None,
            is_active=bool(active),
        )
