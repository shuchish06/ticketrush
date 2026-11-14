"""Trip endpoints — public, no auth required."""

from typing import Optional

from fastapi import APIRouter, Query

from app.repositories.route_repository import RouteRepository
from app.repositories.seat_repository import SeatRepository
from app.repositories.trip_repository import TripRepository
from app.schemas.seat import SeatMap
from app.exceptions.errors import BadRequestError
from app.schemas.trip import Trip, TripFilters, TripPage
from app.services.seat_service import SeatService
from app.services.trip_service import TripService

router = APIRouter(tags=["trips"])


def _get_trip_service() -> TripService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return TripService(
        trip_repo=TripRepository(client),
        route_repo=RouteRepository(client),
    )


def _get_seat_service() -> SeatService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return SeatService(
        trip_repo=TripRepository(client),
        seat_repo=SeatRepository(client),
    )


@router.get("/trips", response_model=TripPage)
async def list_trips(
    origin: Optional[str] = Query(None, description="Filter by origin city"),
    destination: Optional[str] = Query(None, description="Filter by destination city"),
    date: Optional[str] = Query(None, description="Filter by departure date (YYYY-MM-DD)"),
    mode: Optional[str] = Query(None, pattern="^(bus|train)$"),
    min_price: Optional[float] = Query(None, ge=0),
    max_price: Optional[float] = Query(None, ge=0),
    sort: Optional[str] = Query(
        None,
        pattern="^(price_asc|price_desc|departure_asc|mode_asc|mode_desc)$",
    ),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> TripPage:
    """Return a page of trips. Default order is earliest departure first."""
    if min_price is not None and max_price is not None and min_price > max_price:
        raise BadRequestError(
            "min_price cannot be greater than max_price.",
            code="INVALID_PRICE_RANGE",
        )
    service = _get_trip_service()
    filters = TripFilters(
        origin=origin,
        destination=destination,
        date=date,
        mode=mode,
        min_price=min_price,
        max_price=max_price,
        sort=sort,
        page=page,
        limit=limit,
    )
    return service.get_trips(filters)


@router.get("/trips/{trip_id}", response_model=Trip)
async def get_trip(trip_id: str) -> Trip:
    """Return a single trip by id. Returns 404 if not found."""
    service = _get_trip_service()
    return service.get_trip(trip_id)


@router.get("/trips/{trip_id}/seats", response_model=SeatMap)
async def get_trip_seats(trip_id: str) -> SeatMap:
    """Return the public seat map. Does not include who booked a seat."""
    service = _get_seat_service()
    return service.get_seat_map(trip_id)
