"""Seat repository — the only place that queries the `seats` table."""

from app.repositories.base_repository import BaseRepository


class SeatRepository(BaseRepository):
    def list_by_trip(self, trip_id: str) -> list[dict]:
        """
        Return the public seat columns for one trip.

        Passenger identity is never selected here.
        """
        result = (
            self.client.table("seats")
            .select("seat_number, status, vehicle_class, coach")
            .eq("trip_id", trip_id)
            .execute()
        )
        return result.data or []

    def insert_many(self, rows: list[dict]) -> None:
        """Insert seat rows. Used by the seed script."""
        if not rows:
            return
        self.client.table("seats").insert(rows).execute()
