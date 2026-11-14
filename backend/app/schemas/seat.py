from typing import Literal

from pydantic import BaseModel


class SeatSnapshot(BaseModel):
    seat_number: str
    status: Literal["free", "booked"]
    vehicle_class: str | None = None
    coach: str | None = None


class SeatMap(BaseModel):
    trip_id: str
    seats: list[SeatSnapshot]
