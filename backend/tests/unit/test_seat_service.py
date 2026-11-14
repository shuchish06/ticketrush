"""Unit tests for the public seat map."""

import pytest

from app.exceptions.errors import NotFoundError
from app.services.seat_service import SeatService


class FakeTripRepository:
    def __init__(self, trip):
        self.trip = trip

    def get_by_id_with_route(self, trip_id):
        return self.trip


class FakeSeatRepository:
    def __init__(self, rows):
        self.rows = rows
        self.calls = []

    def list_by_trip(self, trip_id):
        self.calls.append(trip_id)
        return list(self.rows)


def test_missing_trip_raises_not_found_and_does_not_read_seats():
    seats = FakeSeatRepository([])
    service = SeatService(trip_repo=FakeTripRepository(None), seat_repo=seats)
    with pytest.raises(NotFoundError) as caught:
        service.get_seat_map("missing")
    assert caught.value.code == "TRIP_NOT_FOUND"
    assert "missing" in caught.value.message
    assert seats.calls == []


def test_seat_map_sorts_naturally_and_hides_identity():
    trip = {"id": "trip-1", "routes": {"origin": "Delhi"}}
    rows = [
        {
            "seat_number": "A10",
            "status": "booked",
            "vehicle_class": "SL",
            "coach": "S4",
            "passenger_name": "Hidden Person",
            "user_id": "user-1",
        },
        {"seat_number": "A2", "status": "free", "vehicle_class": "SL", "coach": "S4"},
        {"seat_number": "B1", "status": "held", "vehicle_class": "SL", "coach": "S5"},
        {"seat_number": "  ", "status": "free", "vehicle_class": "SL", "coach": "S5"},
        {"seat_number": "A1", "status": "free", "vehicle_class": "", "coach": None},
    ]
    service = SeatService(trip_repo=FakeTripRepository(trip), seat_repo=FakeSeatRepository(rows))
    seat_map = service.get_seat_map("trip-1")

    assert seat_map.trip_id == "trip-1"
    assert [seat.seat_number for seat in seat_map.seats] == ["A1", "A2", "A10", "B1"]
    assert seat_map.seats[0].vehicle_class is None
    assert seat_map.seats[1].status == "free"
    assert seat_map.seats[2].status == "booked"
    assert seat_map.seats[3].status == "booked"
    dumped = seat_map.model_dump()
    assert "passenger_name" not in dumped["seats"][2]
    assert "user_id" not in dumped["seats"][2]


def test_trip_with_no_seat_rows_returns_an_empty_map():
    service = SeatService(
        trip_repo=FakeTripRepository({"id": "trip-2"}),
        seat_repo=FakeSeatRepository([]),
    )
    seat_map = service.get_seat_map("trip-2")
    assert seat_map.trip_id == "trip-2"
    assert seat_map.seats == []
