"""Admin user rules — no HTTP knowledge, no direct DB calls."""

from app.exceptions.errors import ForbiddenError, NotFoundError
from app.schemas.admin import UserPage, UserStatusCounts
from app.schemas.user import UserOut


class AdminUserService:
    def __init__(self, user_repo):
        self.user_repo = user_repo

    def list_users(
        self,
        q: str | None = None,
        role: str | None = None,
        status: str | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> UserPage:
        # Support positional calling list_users(q, page, limit)
        if isinstance(role, int) and isinstance(status, int):
            limit = status
            page = role
            role = None
            status = None
        elif isinstance(role, int):
            page = role
            role = None

        term = (q or "").strip().lower()
        role_filter = (role or "").strip().lower()
        status_filter = (status or "").strip().lower()

        counts = {"all": 0, "active": 0, "admins": 0, "disabled": 0}
        rows = []
        for row in self.user_repo.list_all():
            if not row.get("id"):
                continue
            if term and not _matches(row, term):
                continue

            user = _to_out(row)

            counts["all"] += 1
            if user.is_active:
                counts["active"] += 1
            else:
                counts["disabled"] += 1
            if user.role.lower() == "admin":
                counts["admins"] += 1

            if role_filter and user.role.lower() != role_filter:
                continue
            if status_filter == "active" and not user.is_active:
                continue
            if status_filter == "disabled" and user.is_active:
                continue

            rows.append(user)

        rows.sort(key=lambda user: (user.email.lower(), user.uid))
        total = len(rows)
        start = (page - 1) * limit
        return UserPage(
            items=rows[start : start + limit],
            total=total,
            page=page,
            limit=limit,
            status_counts=UserStatusCounts(**counts),
        )

    def set_role(self, actor_id: str, user_id: str, role: str) -> UserOut:
        current = self.user_repo.get_by_id(user_id)
        if current is None:
            raise NotFoundError("User not found.", code="USER_NOT_FOUND")
        if str(actor_id) == str(user_id) and role != "admin":
            raise ForbiddenError(
                "You cannot remove your own admin role.",
                code="CANNOT_DEMOTE_SELF",
            )
        if current.get("role") == role:
            return _to_out(current)
        stored = self.user_repo.update_role(user_id, role)
        if stored is None:
            raise NotFoundError("User not found.", code="USER_NOT_FOUND")
        return _to_out(stored)

    def set_status(self, user_id: str, is_active: bool) -> UserOut:
        current = self.user_repo.get_by_id(user_id)
        if current is None:
            raise NotFoundError("User not found.", code="USER_NOT_FOUND")
        if bool(current.get("is_active", True)) == is_active:
            return _to_out(current)
        stored = self.user_repo.update_status(user_id, is_active)
        if stored is None:
            raise NotFoundError("User not found.", code="USER_NOT_FOUND")
        return _to_out(stored)


def _matches(row: dict, term: str) -> bool:
    uid = str(row.get("id") or "").lower()
    email = str(row.get("email") or "").lower()
    name = str(row.get("display_name") or "").lower()
    return term in uid or term in email or term in name


def _to_out(row: dict) -> UserOut:
    active = row.get("is_active", True)
    if active is None:
        active = True
    return UserOut(
        uid=str(row["id"]),
        email=row.get("email") or "",
        role=row.get("role") or "passenger",
        display_name=row.get("display_name") or "",
        phone=row.get("phone") or None,
        is_active=bool(active),
    )
