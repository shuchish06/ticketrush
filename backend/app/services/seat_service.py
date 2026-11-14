"""Seat-map business logic — no HTTP knowledge, no direct DB calls."""

import re

from app.exceptions.errors import NotFoundError
from app.schemas.seat import SeatMap, SeatSnapshot


class SeatService:
    def __init__(self, trip_repo, seat_repo):
        self.trip_repo = trip_repo
        self.seat_repo = seat_repo

    def get_seat_map(self, trip_id: str) -> SeatMap:
        """
        Return the public seat snapshot for a trip.

        A missing trip is 404. A trip with no generated seats returns an empty
        list. Any status other than `free` is reported as `booked`, so a taken
        seat is never shown as available. Passenger identity is not read.
        """
        trip = self.trip_repo.get_by_id_with_route(trip_id)
        if trip is None:
            raise NotFoundError(f"Trip '{trip_id}' not found.", code="TRIP_NOT_FOUND")

        snapshots = []
        for row in self.seat_repo.list_by_trip(trip_id):
            seat_number = str(row.get("seat_number") or "").strip()
            if not seat_number:
                continue
            snapshots.append(self._map(row, seat_number))

        snapshots.sort(key=lambda seat: _seat_sort_key(seat.seat_number))
        return SeatMap(trip_id=str(trip.get("id") or trip_id), seats=snapshots)

    def _map(self, row: dict, seat_number: str) -> SeatSnapshot:
        status = "free" if row.get("status") == "free" else "booked"
        return SeatSnapshot(
            seat_number=seat_number,
            status=status,
            vehicle_class=_optional_text(row.get("vehicle_class")),
            coach=_optional_text(row.get("coach")),
        )


def _optional_text(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _seat_sort_key(seat_number: str) -> tuple:
    """Sort 2 before 10, and A2 before A10."""
    parts = re.split(r"(\d+)", seat_number)
    key = []
    for part in parts:
        if not part:
            continue
        if part.isdigit():
            key.append((0, int(part)))
        else:
            key.append((1, part.lower()))
    return tuple(key)
