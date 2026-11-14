"""Protected /me endpoint — returns the authenticated user's profile."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_user_service, require_passenger
from app.repositories.booking_repository import BookingRepository
from app.schemas.booking import DashboardOut
from app.schemas.user import ProfileUpdate, UserOut
from app.services.booking_service import BookingService
from app.services.user_service import UserService

router = APIRouter(tags=["me"])


@router.get("/me", response_model=UserOut)
async def get_me(
    current_user: dict = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> UserOut:
    """
    Return the authenticated user's profile.

    The row is created on first login with role passenger. Later calls do not
    change role, display_name, or is_active.
    """
    return user_service.get_or_create_user(
        uid=current_user["uid"],
        email=current_user["email"],
        display_name=current_user.get("display_name"),
    )


@router.patch("/me", response_model=UserOut)
async def update_me(
    payload: ProfileUpdate,
    current_user: dict = Depends(require_passenger),
    user_service: UserService = Depends(get_user_service),
) -> UserOut:
    """Update display_name and phone. Role and email cannot be changed here."""
    return user_service.update_profile(
        uid=current_user["uid"],
        email=current_user["email"],
        current_display_name=current_user.get("display_name"),
        display_name=payload.display_name,
        phone=payload.phone,
    )


@router.get("/me/dashboard", response_model=DashboardOut)
async def my_dashboard(
    current_user: dict = Depends(require_passenger),
) -> DashboardOut:
    """Next upcoming trip and counts of upcoming, past, and cancelled bookings."""
    from app.core.supabase_client import get_supabase_client

    service = BookingService(booking_repo=BookingRepository(get_supabase_client()))
    return service.dashboard(current_user["uid"])
