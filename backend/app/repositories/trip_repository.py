"""Trip repository — the only place that queries the `trips` table."""

from typing import Optional
from uuid import UUID

from psycopg.types.json import Json
from psycopg.rows import dict_row

from app.repositories.base_repository import BaseRepository


class TripRepository(BaseRepository):
    def __init__(self, client, connect=None):
        super().__init__(client)
        self._connect = connect

    def get_all_with_routes(self) -> list[dict]:
        """Return all trips with embedded route data via Supabase join."""
        result = self.client.table("trips").select("*, routes(*)").execute()
        return result.data or []

    def get_by_id_with_route(self, trip_id: str) -> Optional[dict]:
        """
        Return a single trip with embedded route, or None.
        Returns None on malformed UUID or any query error.
        """
        try:
            result = (
                self.client.table("trips")
                .select("*, routes(*)")
                .eq("id", trip_id)
                .execute()
            )
            rows = result.data
            return rows[0] if rows else None
        except Exception:
            return None

    def list_id_and_route(self) -> list[dict]:
        """Return each trip's id and route_id. Capped for the PostgREST row limit."""
        result = (
            self.client.table("trips").select("id, route_id").limit(10000).execute()
        )
        return result.data or []

    def update_schedule(self, trip_id: str, fields: dict) -> Optional[dict]:
        """
        Change departure, arrival, or price on the trip row only.

        Existing booking totals are stored on bookings and are not rewritten.
        """
        if not _is_uuid(trip_id) or not fields:
            return None
        allowed = {key: fields[key] for key in ("departure_time", "arrival_time", "price") if key in fields}
        if not allowed:
            return None
        try:
            result = (
                self.client.table("trips").update(allowed).eq("id", trip_id).execute()
            )
        except Exception:
            return None
        rows = result.data or []
        if not rows:
            return None
        return self.get_by_id_with_route(trip_id)

    def create_with_seats(
        self,
        trip: dict,
        seats: list[dict],
    ) -> dict:
        """Insert one trip and all of its seat rows in a single transaction."""
        connect = self._connect
        if connect is None:
            from app.core.db import connect as default_connect

            connect = default_connect

        with connect() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                if not _is_uuid(trip["route_id"]):
                    conn.rollback()
                    return {"ok": False, "error": "route_not_found"}
                cur.execute(
                    """
                    SELECT id, origin, destination, distance_km, is_active
                    FROM routes
                    WHERE id = %s
                    FOR UPDATE
                    """,
                    (trip["route_id"],),
                )
                route = cur.fetchone()
                if route is None:
                    conn.rollback()
                    return {"ok": False, "error": "route_not_found"}
                if not route["is_active"]:
                    conn.rollback()
                    return {"ok": False, "error": "route_inactive"}

                cur.execute(
                    """
                    INSERT INTO trips (
                      route_id, mode, vehicle_class, departure_time, arrival_time,
                      price, total_seats, seats_booked, seat_layout, status
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, 0, %s, 'scheduled')
                    RETURNING id, departure_time, arrival_time, price, total_seats,
                              seats_booked, status, seat_layout, mode, vehicle_class
                    """,
                    (
                        trip["route_id"],
                        trip["mode"],
                        trip["vehicle_class"],
                        trip["departure_time"],
                        trip["arrival_time"],
                        trip["price"],
                        trip["total_seats"],
                        Json(trip["seat_layout"]),
                    ),
                )
                created = cur.fetchone()
                cur.executemany(
                    """
                    INSERT INTO seats (trip_id, seat_number, vehicle_class, coach, status)
                    VALUES (%s, %s, %s, %s, 'free')
                    """,
                    [
                        (
                            created["id"],
                            seat["seat_number"],
                            seat.get("vehicle_class"),
                            seat.get("coach"),
                        )
                        for seat in seats
                    ],
                )
            conn.commit()

        return {
            "ok": True,
            "trip": {
                "id": str(created["id"]),
                "route_id": str(route["id"]),
                "origin": route["origin"],
                "destination": route["destination"],
                "distance_km": route["distance_km"],
                "mode": created["mode"],
                "vehicle_class": created["vehicle_class"],
                "departure_time": created["departure_time"],
                "arrival_time": created["arrival_time"],
                "price": created["price"],
                "total_seats": created["total_seats"],
                "seats_booked": created["seats_booked"],
                "status": created["status"],
                "seat_layout": created["seat_layout"],
            },
        }

    def cancel_with_bookings(self, trip_id: str) -> dict:
        """
        Cancel a trip and every confirmed booking on it, and free the seats.

        One transaction. A trip that has already departed can still be cancelled
        by an admin.
        """
        connect = self._connect
        if connect is None:
            from app.core.db import connect as default_connect

            connect = default_connect

        if not _is_uuid(trip_id):
            return {"ok": False, "error": "not_found"}

        with connect() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(
                    "SELECT id, status FROM trips WHERE id = %s FOR UPDATE",
                    (trip_id,),
                )
                trip = cur.fetchone()
                if trip is None:
                    conn.rollback()
                    return {"ok": False, "error": "not_found"}
                if trip["status"] == "cancelled":
                    conn.rollback()
                    return {"ok": False, "error": "already_cancelled"}

                cur.execute(
                    """
                    SELECT id FROM bookings
                    WHERE trip_id = %s AND status = 'confirmed'
                    ORDER BY id
                    FOR UPDATE
                    """,
                    (trip_id,),
                )
                booking_ids = [row["id"] for row in cur.fetchall()]

                cur.execute(
                    """
                    UPDATE booking_seats
                    SET status = 'cancelled'
                    WHERE trip_id = %s AND status = 'booked'
                    """,
                    (trip_id,),
                )
                cur.execute(
                    """
                    UPDATE seats
                    SET status = 'free'
                    WHERE trip_id = %s AND status = 'booked'
                    """,
                    (trip_id,),
                )
                if booking_ids:
                    cur.execute(
                        """
                        UPDATE bookings
                        SET status = 'cancelled', cancelled_at = now()
                        WHERE trip_id = %s AND status = 'confirmed'
                        """,
                        (trip_id,),
                    )
                cur.execute(
                    """
                    UPDATE trips
                    SET status = 'cancelled', seats_booked = 0
                    WHERE id = %s
                    """,
                    (trip_id,),
                )
            conn.commit()

        return {"ok": True, "bookings_cancelled": len(booking_ids)}

    def delete_permanently(self, trip_id: str) -> dict:
        """
        Remove the trip, its seats, and every booking on it.

        Seats are removed by the trip foreign key. Booking rows are removed
        first because they restrict deleting the trip.
        """
        connect = self._connect
        if connect is None:
            from app.core.db import connect as default_connect

            connect = default_connect

        if not _is_uuid(trip_id):
            return {"ok": False, "error": "not_found"}

        with connect() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(
                    "SELECT id FROM trips WHERE id = %s FOR UPDATE",
                    (trip_id,),
                )
                if cur.fetchone() is None:
                    conn.rollback()
                    return {"ok": False, "error": "not_found"}
                cur.execute(
                    "DELETE FROM booking_seats WHERE trip_id = %s",
                    (trip_id,),
                )
                cur.execute(
                    "DELETE FROM bookings WHERE trip_id = %s",
                    (trip_id,),
                )
                bookings_removed = cur.rowcount
                cur.execute("DELETE FROM trips WHERE id = %s", (trip_id,))
            conn.commit()

        return {"ok": True, "bookings_removed": bookings_removed}

    def upsert(self, data: dict) -> dict:
        """Upsert a trip record (used by seed script)."""
        result = (
            self.client.table("trips").upsert(data, on_conflict="id").execute()
        )
        return result.data[0]


def _is_uuid(value: str) -> bool:
    try:
        UUID(str(value))
    except (ValueError, TypeError, AttributeError):
        return False
    return True
