"""Admin catalog: locations, routes, and trips."""

from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import require_admin
from app.repositories.booking_repository import BookingRepository
from app.repositories.location_repository import LocationRepository
from app.repositories.route_repository import RouteRepository
from app.repositories.trip_repository import TripRepository
from app.repositories.user_repository import UserRepository
from app.schemas.admin import (
    AdminBooking,
    AdminBookingPage,
    AdminRoute,
    AdminRouteCreate,
    AdminRoutePage,
    AdminRouteUpdate,
    AdminTrip,
    AdminTripCreate,
    AdminTripPage,
    AdminTripUpdate,
    DashboardStats,
    LocationCreate,
    RoleUpdate,
    StatusUpdate,
    RouteDeleteRequest,
    RouteDeleteResult,
    TripCancelResult,
    TripDeleteResult,
    TripPassengerPage,
    TripSummary,
    UserPage,
)
from app.schemas.location import LocationOut
from app.schemas.user import UserOut
from app.services.admin_booking_service import AdminBookingService
from app.services.admin_route_service import AdminRouteService
from app.services.admin_trip_service import AdminTripService
from app.services.admin_user_service import AdminUserService
from app.services.location_service import LocationService

router = APIRouter(prefix="/admin", tags=["admin"])


def _location_service() -> LocationService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return LocationService(location_repo=LocationRepository(client))


def _route_service() -> AdminRouteService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return AdminRouteService(
        route_repo=RouteRepository(client),
        trip_repo=TripRepository(client),
        location_repo=LocationRepository(client),
    )


def _booking_service() -> AdminBookingService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return AdminBookingService(
        booking_repo=BookingRepository(client),
        trip_repo=TripRepository(client),
        user_repo=UserRepository(client),
    )


def _user_service() -> AdminUserService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return AdminUserService(user_repo=UserRepository(client))


def _trip_service() -> AdminTripService:
    from app.core.supabase_client import get_supabase_client

    client = get_supabase_client()
    return AdminTripService(
        trip_repo=TripRepository(client),
        booking_repo=BookingRepository(client),
    )


@router.get("/locations", response_model=list[LocationOut])
async def list_locations(
    _admin: dict = Depends(require_admin),
) -> list[LocationOut]:
    """Active cities and stations. The route form uses this list."""
    return _location_service().list_active()


@router.post("/locations", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
async def add_location(
    body: LocationCreate,
    _admin: dict = Depends(require_admin),
) -> LocationOut:
    """Add a city or station to the autocomplete catalog."""
    return _location_service().create(body.name, body.kind, body.code)


@router.post("/routes", response_model=AdminRoute, status_code=status.HTTP_201_CREATED)
async def add_route(
    body: AdminRouteCreate,
    _admin: dict = Depends(require_admin),
) -> AdminRoute:
    """Add a route. Origin and destination stay text, not location ids."""
    return _route_service().create(body.origin, body.destination, body.distance_km, body.mode)


@router.get("/routes", response_model=AdminRoutePage)
async def list_routes(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_admin),
) -> AdminRoutePage:
    """List every route, including inactive ones."""
    return _route_service().list_routes(page, limit)


@router.patch("/routes/{route_id}", response_model=AdminRoute)
async def edit_route(
    route_id: str,
    body: AdminRouteUpdate,
    _admin: dict = Depends(require_admin),
) -> AdminRoute:
    """Edit origin, destination, distance, or mode."""
    return _route_service().update(
        route_id, body.origin, body.destination, body.distance_km, body.mode
    )


@router.post("/routes/{route_id}/activate", response_model=AdminRoute)
async def activate_route(
    route_id: str,
    _admin: dict = Depends(require_admin),
) -> AdminRoute:
    """Show the route again so new trips can use it."""
    return _route_service().activate(route_id)


@router.post("/routes/delete", response_model=RouteDeleteResult)
async def delete_routes(
    body: RouteDeleteRequest,
    _admin: dict = Depends(require_admin),
) -> RouteDeleteResult:
    """Permanently delete the selected routes. A route with trips is kept."""
    return _route_service().delete_routes(body.route_ids)


@router.delete("/routes/{route_id}", response_model=AdminRoute)
async def deactivate_route(
    route_id: str,
    _admin: dict = Depends(require_admin),
) -> AdminRoute:
    """Soft-delete a route. Rejected when a future trip still uses it."""
    return _route_service().deactivate(route_id)


@router.post("/trips", response_model=AdminTrip, status_code=status.HTTP_201_CREATED)
async def add_trip(
    body: AdminTripCreate,
    _admin: dict = Depends(require_admin),
) -> AdminTrip:
    """Create a trip and its seat rows in one transaction."""
    return _trip_service().create(body)


@router.get("/trips", response_model=AdminTripPage)
async def list_trips(
    mode: Optional[Literal["bus", "train"]] = None,
    status_filter: Optional[Literal["scheduled", "cancelled", "departed"]] = Query(None, alias="status"),
    route_id: Optional[str] = None,
    on: Optional[date] = Query(None, alias="date"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_admin),
) -> AdminTripPage:
    """List every trip, including past and cancelled ones."""
    return _trip_service().list_trips(page, limit, mode, status_filter, route_id, on)


@router.patch("/trips/{trip_id}", response_model=AdminTrip)
async def edit_trip(
    trip_id: str,
    body: AdminTripUpdate,
    _admin: dict = Depends(require_admin),
) -> AdminTrip:
    """
    Change departure, arrival, or price.

    Stored booking totals are left unchanged.
    """
    return _trip_service().update(
        trip_id, body.departure_time, body.arrival_time, body.price
    )


@router.delete("/trips/{trip_id}", response_model=TripDeleteResult)
async def delete_trip(
    trip_id: str,
    _admin: dict = Depends(require_admin),
) -> TripDeleteResult:
    """Remove the trip and its bookings. Seats go with the trip."""
    return _trip_service().delete(trip_id)


@router.post("/trips/{trip_id}/cancel", response_model=TripCancelResult)
async def cancel_trip(
    trip_id: str,
    _admin: dict = Depends(require_admin),
) -> TripCancelResult:
    """Cancel the trip and every confirmed booking on it."""
    return _trip_service().cancel(trip_id)


@router.get("/trips/{trip_id}", response_model=AdminTrip)
async def get_trip(
    trip_id: str,
    _admin: dict = Depends(require_admin),
) -> AdminTrip:
    """Return complete trip details for admin including arrival_time, vehicle_class, and status."""
    return _trip_service().get_trip(trip_id)


@router.get("/trips/{trip_id}/summary", response_model=TripSummary)
async def trip_summary(
    trip_id: str,
    _admin: dict = Depends(require_admin),
) -> TripSummary:
    """Total seats, seats sold, seats left, and confirmed revenue."""
    return _trip_service().summary(trip_id)


@router.get("/trips/{trip_id}/bookings", response_model=TripPassengerPage)
async def trip_bookings(
    trip_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_admin),
) -> TripPassengerPage:
    """Passenger names and seats for one trip."""
    return _trip_service().passengers(trip_id, page, limit)


@router.get("/dashboard/stats", response_model=DashboardStats)
async def dashboard_stats(
    _admin: dict = Depends(require_admin),
) -> DashboardStats:
    """Trip count, booking count, seats sold, and confirmed revenue."""
    return _booking_service().stats()


@router.get("/bookings", response_model=AdminBookingPage)
async def list_bookings(
    status_filter: Optional[Literal["confirmed", "cancelled", "upcoming", "past"]] = Query(
        None, alias="status"
    ),
    trip_id: Optional[str] = None,
    on: Optional[date] = Query(None, alias="date"),
    user: Optional[str] = Query(None, max_length=80),
    q: Optional[str] = Query(None, max_length=80),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_admin),
) -> AdminBookingPage:
    """Every booking. `date` is the trip departure date. `user` or `q` matches id, email, name, or passenger."""
    search_term = user or q
    return _booking_service().list_bookings(page, limit, status_filter, trip_id, on, search_term)


@router.post("/bookings/{booking_id}/cancel", response_model=AdminBooking)
async def cancel_booking(
    booking_id: str,
    _admin: dict = Depends(require_admin),
) -> AdminBooking:
    """Cancel a booking for a passenger, including after the trip has departed."""
    return _booking_service().cancel(booking_id)


@router.get("/users", response_model=UserPage)
async def list_users(
    q: Optional[str] = Query(None, max_length=80),
    role: Optional[str] = Query(None, max_length=20),
    status: Optional[str] = Query(None, max_length=20),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_admin),
) -> UserPage:
    """Search profiles by id, email, or display name with optional role and status filters."""
    return _user_service().list_users(q, role, status, page, limit)


@router.post("/users/{user_id}/role", response_model=UserOut)
async def set_user_role(
    user_id: str,
    body: RoleUpdate,
    admin: dict = Depends(require_admin),
) -> UserOut:
    """Change a user's role. An admin cannot remove their own admin role."""
    return _user_service().set_role(admin["uid"], user_id, body.role)


@router.patch("/users/{user_id}/status", response_model=UserOut)
async def set_user_status(
    user_id: str,
    body: StatusUpdate,
    _admin: dict = Depends(require_admin),
) -> UserOut:
    """Enable or disable an account. A disabled user receives 403 on protected routes."""
    return _user_service().set_status(user_id, body.is_active)
