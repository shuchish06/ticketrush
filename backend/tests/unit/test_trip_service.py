"""Unit tests for trip filtering, sorting, and paging."""

from app.exceptions.errors import BadRequestError
from app.schemas.trip import TripFilters
from app.services.trip_service import TripService
import pytest


class FakeTripRepository:
    def __init__(self, rows):
        self.rows = rows

    def get_all_with_routes(self):
        return list(self.rows)


def _row(trip_id, origin, destination, price, departure, mode="bus"):
    return {
        "id": trip_id,
        "route_id": "route-1",
        "departure_time": departure,
        "price": price,
        "total_seats": 40,
        "seats_booked": 0,
        "mode": mode,
        "routes": {
            "origin": origin,
            "destination": destination,
            "distance_km": 100,
            "mode": mode,
        },
    }


def _service():
    rows = [
        _row("b", "Delhi", "Jaipur", 400, "2026-11-16T09:00:00+00:00", "train"),
        _row("a", "Delhi", "Jaipur", 200, "2026-11-17T09:00:00+00:00", "bus"),
        _row("c", "Mumbai", "Pune", 100, "2026-11-15T09:00:00+00:00", "bus"),
    ]
    return TripService(trip_repo=FakeTripRepository(rows), route_repo=None)


def test_pages_after_filters_and_sorts_by_price():
    page = _service().get_trips(
        TripFilters(origin="Delhi", sort="price_asc", page=1, limit=1)
    )
    assert page.total == 2
    assert page.page == 1
    assert page.limit == 1
    assert [item.id for item in page.items] == ["a"]

    second = _service().get_trips(
        TripFilters(origin="Delhi", sort="price_desc", page=2, limit=1)
    )
    assert [item.id for item in second.items] == ["a"]


def test_sorts_by_mode_then_departure():
    page = _service().get_trips(TripFilters(sort="mode_asc", limit=10))
    assert [item.mode for item in page.items] == ["bus", "bus", "train"]
    assert page.items[0].id == "c"

    desc = _service().get_trips(TripFilters(sort="mode_desc", limit=10))
    assert desc.items[0].mode == "train"


def test_filters_price_range():
    page = _service().get_trips(TripFilters(min_price=150, max_price=200, limit=10))
    assert [item.id for item in page.items] == ["a"]


def test_rejects_inverted_price_range():
    with pytest.raises(BadRequestError) as caught:
        _service().get_trips(TripFilters(min_price=10, max_price=1))
    assert caught.value.code == "INVALID_PRICE_RANGE"


def test_default_sort_is_departure():
    page = _service().get_trips(TripFilters(limit=10))
    assert [item.id for item in page.items] == ["c", "b", "a"]
