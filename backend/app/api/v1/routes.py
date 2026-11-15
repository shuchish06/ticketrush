"""Public route endpoints."""

from fastapi import APIRouter, Query

from app.repositories.booking_repository import BookingRepository
from app.repositories.route_repository import RouteRepository
from app.repositories.trip_repository import TripRepository
from app.schemas.route import PopularRoute
from app.services.route_service import RouteService

router = APIRouter(tags=["routes"])


def _get_route_service() -> RouteService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return RouteService(
        route_repo=RouteRepository(client),
        trip_repo=TripRepository(client),
        booking_repo=BookingRepository(client),
    )


@router.get("/routes/popular", response_model=list[PopularRoute])
async def popular_routes() -> list[PopularRoute]:
    """Return the top active routes by confirmed bookings, for the home page."""
    service = _get_route_service()
    return service.get_popular()


@router.get("/routes", response_model=list[PopularRoute])
async def list_routes(
    mode: str | None = Query(None, description="Filter by travel mode (bus or train)"),
    limit: int = Query(50, ge=1, le=100, description="Maximum routes to return"),
    sort: str = Query("all", description="Sort order: all, popular, recent, alphabetical"),
) -> list[PopularRoute]:
    """Return all active routes for users, supporting mode filter and sorting."""
    service = _get_route_service()
    return service.list_routes(mode=mode, limit=limit, sort=sort)

