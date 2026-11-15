from pydantic import BaseModel


class PopularRoute(BaseModel):
    id: str
    origin: str
    destination: str
    distance_km: int
    mode: str
    booking_count: int
    trip_count: int = 0

