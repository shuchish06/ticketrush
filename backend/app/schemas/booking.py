from pydantic import BaseModel, Field, field_validator


class SeatRequest(BaseModel):
    seat_number: str = Field(min_length=1, max_length=20)
    passenger_name: str = Field(min_length=1, max_length=80)

    @field_validator("seat_number", "passenger_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("must not be blank")
        return text


class CreateBookingRequest(BaseModel):
    trip_id: str
    seats: list[SeatRequest] = Field(min_length=1, max_length=6)


class BookingSeatOut(BaseModel):
    seat_number: str
    passenger_name: str


class BookingOut(BaseModel):
    id: str
    trip_id: str
    status: str
    state: str
    total_price: float
    created_at: str
    origin: str
    destination: str
    origin_code: str = ""
    destination_code: str = ""
    departure_time: str
    mode: str
    seats: list[BookingSeatOut]


class BookingPage(BaseModel):
    items: list[BookingOut]
    total: int
    page: int
    limit: int


class NextTripOut(BaseModel):
    booking_id: str
    trip_id: str
    origin: str
    destination: str
    departure_time: str
    mode: str
    seat_numbers: list[str]


class DashboardOut(BaseModel):
    next_trip: NextTripOut | None
    upcoming_count: int
    past_count: int
    cancelled_count: int
