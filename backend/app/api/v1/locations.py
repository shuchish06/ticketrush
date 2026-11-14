"""Location autocomplete — public, no auth required."""

from typing import Literal, Optional

from fastapi import APIRouter, Query

from app.repositories.location_repository import LocationRepository
from app.schemas.location import LocationOut
from app.services.location_service import LocationService

router = APIRouter(tags=["locations"])


def _get_location_service() -> LocationService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return LocationService(location_repo=LocationRepository(client))


@router.get("/locations", response_model=list[LocationOut])
async def search_locations(
    q: Optional[str] = Query(
        None,
        max_length=80,
        description="Case-insensitive match against city name or station code",
    ),
    kind: Optional[Literal["city", "station"]] = Query(
        None,
        description="city for bus search, station for train search",
    ),
) -> list[LocationOut]:
    """Return up to 10 active cities or stations for autocomplete."""
    service = _get_location_service()
    return service.search(q, kind)
