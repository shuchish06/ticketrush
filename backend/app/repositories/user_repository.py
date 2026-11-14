"""User repository — the only place that queries the `users` table."""

from typing import Optional

from app.repositories.base_repository import BaseRepository


class UserRepository(BaseRepository):
    def list_all(self) -> list[dict]:
        """Return every profile. Capped for the PostgREST row limit."""
        result = self.client.table("users").select("*").limit(10000).execute()
        return result.data or []

    def get_by_id(self, user_id: str) -> Optional[dict]:
        """Return a user record by id or None."""
        result = (
            self.client.table("users").select("*").eq("id", user_id).execute()
        )
        rows = result.data
        return rows[0] if rows else None

    def upsert(self, data: dict) -> dict:
        """Upsert a user record (keyed on id)."""
        result = (
            self.client.table("users").upsert(data, on_conflict="id").execute()
        )
        return result.data[0]

    def insert_if_absent(self, data: dict) -> None:
        """Insert a profile. An existing id is left unchanged, including role."""
        (
            self.client.table("users")
            .upsert(
                data,
                on_conflict="id",
                ignore_duplicates=True,
                default_to_null=False,
            )
            .execute()
        )

    def update_profile(self, user_id: str, fields: dict) -> dict:
        """Update display_name and/or phone. Role and email are not in `fields`."""
        result = (
            self.client.table("users").update(fields).eq("id", user_id).execute()
        )
        return result.data[0]

    def update_role(self, user_id: str, role: str) -> Optional[dict]:
        """Set role only. Other profile columns stay as they are."""
        result = (
            self.client.table("users").update({"role": role}).eq("id", user_id).execute()
        )
        rows = result.data or []
        return rows[0] if rows else None

    def update_status(self, user_id: str, is_active: bool) -> Optional[dict]:
        """Enable or disable the account. Role and profile fields stay as they are."""
        result = (
            self.client.table("users")
            .update({"is_active": is_active})
            .eq("id", user_id)
            .execute()
        )
        rows = result.data or []
        return rows[0] if rows else None

    def update_email(self, user_id: str, email: str) -> dict:
        """Update the stored email. Role, display name, and status stay as they are."""
        result = (
            self.client.table("users")
            .update({"email": email})
            .eq("id", user_id)
            .execute()
        )
        return result.data[0]

    def check_auth_user_status(self, email: str) -> str:
        """
        Check if a user exists in auth.users and whether their email is verified.
        Returns 'verified', 'unverified', or 'not_found'.
        """
        target_email = email.strip().lower()

        # 1. Try DB RPC helper if installed
        try:
            rpc_res = self.client.rpc(
                "check_user_status", {"lookup_email": target_email}
            ).execute()
            if rpc_res.data in ("verified", "unverified", "not_found"):
                return rpc_res.data
        except Exception:
            pass

        # 2. Query GoTrue admin list_users using service role key
        page = 1
        per_page = 50
        while True:
            users = self.client.auth.admin.list_users(page=page, per_page=per_page)
            if not users:
                break
            for user in users:
                if user.email and user.email.strip().lower() == target_email:
                    if getattr(user, "email_confirmed_at", None) is not None:
                        return "verified"
                    return "unverified"
            if len(users) < per_page:
                break
            page += 1

        return "not_found"
