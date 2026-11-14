"""Shared FastAPI dependencies."""

from fastapi import Depends, Request

from app.core import security
from app.exceptions.errors import ForbiddenError, UnauthorizedError


def get_user_service():
    """Dependency that returns a configured UserService instance."""
    from app.core.supabase_client import get_supabase_client
    from app.repositories.user_repository import UserRepository
    from app.services.user_service import UserService

    client = get_supabase_client()
    return UserService(user_repo=UserRepository(client))


async def get_current_user(
    request: Request,
    user_service=Depends(get_user_service),
) -> dict:
    """
    Verify the bearer token, then load role and is_active from public.users.

    The token supplies the user id and email. A disabled account is rejected
    with 403. A profile that does not exist yet is treated as an active
    passenger so the first /me call can create the row.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header:
        raise UnauthorizedError("Authorization header is missing.")

    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise UnauthorizedError(
            "Authorization header must be in 'Bearer <token>' format."
        )

    identity = security.verify_token(parts[1])
    if not identity.get("uid"):
        raise UnauthorizedError("Token is missing a user id.")

    account = user_service.get_account(identity["uid"])
    if account is not None and not account.is_active:
        raise ForbiddenError(
            "This account is disabled.",
            code="USER_INACTIVE",
        )

    if account is None:
        return {
            "uid": identity["uid"],
            "email": identity.get("email") or "",
            "display_name": identity.get("display_name"),
            "role": "passenger",
            "is_active": True,
        }

    return {
        "uid": account.uid,
        "email": identity.get("email") or account.email,
        "display_name": account.display_name,
        "role": account.role,
        "is_active": True,
    }


async def require_passenger(current_user: dict = Depends(get_current_user)) -> dict:
    """Passenger routes. An admin token is the wrong role here."""
    if current_user.get("role") != "passenger":
        raise ForbiddenError(
            "Passenger access required.",
            code="PASSENGER_REQUIRED",
        )
    return current_user


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Allow the request only when public.users.role is admin."""
    if current_user.get("role") != "admin":
        raise ForbiddenError("Admin access required.", code="ADMIN_REQUIRED")
    return current_user
