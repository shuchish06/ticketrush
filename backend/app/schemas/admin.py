"""Admin request and response models."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.user import UserOut


class LocationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    kind: Literal["city", "station"] = "city"
    code: str | None = Field(default=None, max_length=12)


class CoachLayout(BaseModel):
    coach: str = Field(min_length=1, max_length=12)
    seats: int = Field(ge=1, le=200)
    vehicle_class: str | None = Field(default=None, max_length=20)


class SeatLayout(BaseModel):
    pattern: Literal["2+2", "2+3", "2+1", "1+1", "sequence"] | None = None
    rows: int | None = Field(default=None, ge=1, le=500)
    coaches: list[CoachLayout] | None = None


class AdminRouteCreate(BaseModel):
    origin: str = Field(min_length=1, max_length=80)
    destination: str = Field(min_length=1, max_length=80)
    distance_km: int = Field(ge=1, le=10000)
    mode: Literal["bus", "train"] = "bus"


class AdminRouteUpdate(BaseModel):
    origin: str | None = Field(default=None, min_length=1, max_length=80)
    destination: str | None = Field(default=None, min_length=1, max_length=80)
    distance_km: int | None = Field(default=None, ge=1, le=10000)
    mode: Literal["bus", "train"] | None = None


class AdminRoute(BaseModel):
    id: str
    origin: str
    destination: str
    distance_km: int
    mode: str
    is_active: bool


class AdminRoutePage(BaseModel):
    items: list[AdminRoute]
    total: int
    page: int
    limit: int


class RouteDeleteRequest(BaseModel):
    route_ids: list[str] = Field(min_length=1, max_length=100)


class RouteDeleteBlocked(BaseModel):
    id: str
    detail: str
    code: str


class RouteDeleteResult(BaseModel):
    deleted: list[str]
    blocked: list[RouteDeleteBlocked]


class AdminTripCreate(BaseModel):
    route_id: str
    mode: Literal["bus", "train"]
    vehicle_class: str = Field(min_length=1, max_length=20)
    departure_time: datetime
    arrival_time: datetime
    price: float = Field(gt=0, le=100000)
    total_seats: int = Field(ge=1, le=2000)
    seat_layout: SeatLayout


class AdminTripUpdate(BaseModel):
    departure_time: datetime | None = None
    arrival_time: datetime | None = None
    price: float | None = Field(default=None, gt=0, le=100000)


class AdminTrip(BaseModel):
    id: str
    route_id: str
    origin: str
    destination: str
    distance_km: int
    mode: str
    vehicle_class: str
    departure_time: str
    arrival_time: str | None = None
    price: float
    total_seats: int
    seats_booked: int
    status: str
    seat_layout: dict


class AdminTripStatusCounts(BaseModel):
    all: int = 0
    scheduled: int = 0
    departed: int = 0
    cancelled: int = 0


class AdminTripPage(BaseModel):
    items: list[AdminTrip]
    total: int
    page: int
    limit: int
    status_counts: AdminTripStatusCounts | None = None


class TripCancelResult(BaseModel):
    trip_id: str
    status: str
    bookings_cancelled: int


class TripDeleteResult(BaseModel):
    trip_id: str
    bookings_removed: int


class TripSummary(BaseModel):
    trip_id: str
    total_seats: int
    sold: int
    remaining: int
    revenue: float


class TripPassenger(BaseModel):
    booking_id: str
    user_id: str
    passenger_name: str
    seat_number: str
    status: str
    paid: float = 0.0


class TripPassengerPage(BaseModel):
    items: list[TripPassenger]
    total: int
    page: int
    limit: int


class DashboardStats(BaseModel):
    trip_count: int
    booking_count: int
    seats_sold: int
    revenue: float


class AdminBookingSeat(BaseModel):
    seat_number: str
    passenger_name: str


class AdminBooking(BaseModel):
    id: str
    user_id: str
    email: str
    display_name: str
    trip_id: str
    status: str
    state: str
    total_price: float
    created_at: str
    origin: str
    destination: str
    departure_time: str
    mode: str
    seats: list[AdminBookingSeat]


class AdminBookingStatusCounts(BaseModel):
    all: int = 0
    upcoming: int = 0
    cancelled: int = 0
    past: int = 0


class AdminBookingPage(BaseModel):
    items: list[AdminBooking]
    total: int
    page: int
    limit: int
    status_counts: AdminBookingStatusCounts | None = None


class UserStatusCounts(BaseModel):
    all: int = 0
    active: int = 0
    admins: int = 0
    disabled: int = 0


class UserPage(BaseModel):
    items: list[UserOut]
    total: int
    page: int
    limit: int
    status_counts: UserStatusCounts | None = None


class RoleUpdate(BaseModel):
    role: Literal["admin", "passenger"]


class StatusUpdate(BaseModel):
    is_active: bool
