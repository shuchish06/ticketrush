from typing import Optional

from pydantic import BaseModel


class RouteInfo(BaseModel):
    id: str
    origin: str
    destination: str
    distance_km: int


class Trip(BaseModel):
    id: str
    route_id: str
    origin: str
    destination: str
    distance_km: int
    departure_time: str  # ISO string
    arrival_time: str | None = None
    price: float
    total_seats: int
    seats_booked: int
    mode: str = "bus"


class TripFilters(BaseModel):
    origin: Optional[str] = None
    destination: Optional[str] = None
    date: Optional[str] = None  # YYYY-MM-DD
    mode: Optional[str] = None  # bus | train
    min_price: Optional[float] = None
    max_price: Optional[float] = None
    sort: Optional[str] = None
    page: int = 1
    limit: int = 20


class TripPage(BaseModel):
    items: list[Trip]
    total: int
    page: int
    limit: int
