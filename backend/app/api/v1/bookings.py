"""Passenger booking endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_user_service, require_passenger
from app.repositories.booking_repository import BookingRepository
from app.schemas.booking import BookingOut, BookingPage, CreateBookingRequest
from app.services.booking_service import BookingService
from app.services.user_service import UserService

router = APIRouter(tags=["bookings"])


def _get_booking_service() -> BookingService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return BookingService(booking_repo=BookingRepository(client))


@router.post("/bookings", response_model=BookingOut, status_code=201)
async def create_booking(
    payload: CreateBookingRequest,
    current_user: dict = Depends(require_passenger),
    user_service: UserService = Depends(get_user_service),
) -> BookingOut:
    """Book 1 to 6 seats. The whole request is saved, or none of it is."""
    user_service.get_or_create_user(
        uid=current_user["uid"],
        email=current_user["email"],
        display_name=current_user.get("display_name"),
    )
    service = _get_booking_service()
    return service.create_booking(
        user_id=current_user["uid"],
        trip_id=payload.trip_id,
        seats=[seat.model_dump() for seat in payload.seats],
    )


@router.get("/bookings/me", response_model=BookingPage)
async def list_my_bookings(
    status: Optional[str] = Query(None, pattern="^(upcoming|past|cancelled)$"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_passenger),
) -> BookingPage:
    """Return the caller's bookings. `status` is upcoming, past, or cancelled."""
    service = _get_booking_service()
    return service.list_mine(current_user["uid"], status, page, limit)


@router.get("/bookings/{booking_id}", response_model=BookingOut)
async def get_booking(
    booking_id: str,
    current_user: dict = Depends(require_passenger),
) -> BookingOut:
    """Return one ticket. Only the passenger who booked it can view it."""
    service = _get_booking_service()
    return service.get_booking(current_user["uid"], booking_id)


@router.delete("/bookings/{booking_id}", response_model=BookingOut)
async def cancel_booking(
    booking_id: str,
    current_user: dict = Depends(require_passenger),
) -> BookingOut:
    """Cancel the caller's booking and free the seats, before departure."""
    service = _get_booking_service()
    return service.cancel_booking(current_user["uid"], booking_id)
