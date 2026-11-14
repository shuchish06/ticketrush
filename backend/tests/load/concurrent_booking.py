"""
Fire many bookings at one seat.

Run against a reachable Postgres database and a running API:

    RUN_BOOKING_LOAD=1 \
    BOOKING_BASE_URL=http://localhost:8000 \
    BOOKING_TOKEN=<passenger access token> \
    BOOKING_TRIP_ID=<uuid> \
    BOOKING_SEAT=1 \
    python -m pytest tests/load/concurrent_booking.py -q

Exactly one request should return 201. The rest should return 409.
"""

import os
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest

REQUESTS = 50


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} is required")
    return value


def test_concurrent_booking_allows_one_winner():
    if os.environ.get("RUN_BOOKING_LOAD") != "1":
        pytest.skip("Set RUN_BOOKING_LOAD=1 to run this against the live API.")

    base_url = os.environ.get("BOOKING_BASE_URL", "http://localhost:8000").rstrip("/")
    token = _required("BOOKING_TOKEN")
    trip_id = _required("BOOKING_TRIP_ID")
    seat = _required("BOOKING_SEAT")
    payload = {
        "trip_id": trip_id,
        "seats": [{"seat_number": seat, "passenger_name": "Load Test"}],
    }
    headers = {"Authorization": f"Bearer {token}"}

    def book(_index: int) -> int:
        response = httpx.post(
            f"{base_url}/api/v1/bookings",
            json=payload,
            headers=headers,
            timeout=30,
        )
        return response.status_code

    with ThreadPoolExecutor(max_workers=REQUESTS) as pool:
        codes = list(pool.map(book, range(REQUESTS)))

    assert codes.count(201) == 1
    assert codes.count(409) == REQUESTS - 1
