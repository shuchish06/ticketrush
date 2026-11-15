"""Booking repository — the only place that queries booking tables."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from psycopg.errors import CheckViolation, ForeignKeyViolation, UniqueViolation
from psycopg.rows import dict_row

from app.core.time import as_utc, isoformat_utc
from app.repositories.base_repository import BaseRepository

_BOOKING_COLUMNS = (
    "id, user_id, trip_id, status, total_price, created_at, cancelled_at, "
    "booking_seats(seat_number, passenger_name, status), "
    "trips(departure_time, mode, status, routes(origin, destination))"
)


class BookingRepository(BaseRepository):
    def __init__(self, client, connect=None):
        super().__init__(client)
        self._connect = connect

    def list_confirmed_trip_ids(self) -> list[str]:
        """
        Return the trip id of each confirmed booking.

        Cancelled bookings are not included. Capped for the PostgREST row limit.
        """
        result = (
            self.client.table("bookings")
            .select("trip_id")
            .eq("status", "confirmed")
            .limit(10000)
            .execute()
        )
        return [row["trip_id"] for row in (result.data or []) if row.get("trip_id")]

    def list_all(self) -> list[dict]:
        """Return every booking. Capped for the PostgREST row limit."""
        result = (
            self.client.table("bookings")
            .select(_BOOKING_COLUMNS)
            .limit(10000)
            .execute()
        )
        return self._coded(result.data or [])

    def list_for_user(self, user_id: str) -> list[dict]:
        """Return the caller's bookings with trip and seat details."""
        result = (
            self.client.table("bookings")
            .select(_BOOKING_COLUMNS)
            .eq("user_id", user_id)
            .limit(10000)
            .execute()
        )
        return self._coded(result.data or [])

    def list_for_trip(self, trip_id: str) -> list[dict]:
        """Return every booking on one trip, including cancelled ones."""
        result = (
            self.client.table("bookings")
            .select(_BOOKING_COLUMNS)
            .eq("trip_id", trip_id)
            .limit(10000)
            .execute()
        )
        return self._coded(result.data or [])

    def get_by_id(self, booking_id: str) -> dict | None:
        """Return one booking, or None when the id is missing or malformed."""
        if not _is_uuid(booking_id):
            return None
        try:
            result = (
                self.client.table("bookings")
                .select(_BOOKING_COLUMNS)
                .eq("id", booking_id)
                .execute()
            )
        except Exception:
            return None
        rows = result.data or []
        coded = self._coded(rows[:1])
        return coded[0] if coded else None

    def create_booking(self, user_id: str, trip_id: str, seats: list[dict]) -> dict:
        """
        Book every requested seat in one transaction, or book none.

        Locks the trip, then the seat rows, then inserts the booking. A second
        request for a locked seat waits and then finds it already booked.
        """
        if not _is_uuid(trip_id) or not _is_uuid(user_id):
            return {"ok": False, "error": "trip_not_found"}

        seat_numbers = [seat["seat_number"] for seat in seats]
        try:
            with self._connection() as conn:
                with conn.cursor(row_factory=dict_row) as cur:
                    cur.execute(
                        """
                        SELECT t.id, t.status, t.departure_time, t.price, t.mode,
                               r.origin, r.destination
                        FROM trips t
                        JOIN routes r ON r.id = t.route_id
                        WHERE t.id = %s
                        FOR UPDATE OF t
                        """,
                        (trip_id,),
                    )
                    trip = cur.fetchone()
                    if trip is None:
                        conn.rollback()
                        return {"ok": False, "error": "trip_not_found"}
                    if trip["status"] == "cancelled":
                        conn.rollback()
                        return {"ok": False, "error": "trip_cancelled"}
                    if as_utc(trip["departure_time"]) <= datetime.now(timezone.utc):
                        conn.rollback()
                        return {"ok": False, "error": "trip_departed"}

                    cur.execute(
                        """
                        SELECT id, seat_number, status
                        FROM seats
                        WHERE trip_id = %s AND seat_number = ANY(%s)
                        ORDER BY seat_number
                        FOR UPDATE
                        """,
                        (trip_id, seat_numbers),
                    )
                    locked = {row["seat_number"]: row for row in cur.fetchall()}
                    if any(number not in locked for number in seat_numbers):
                        conn.rollback()
                        return {"ok": False, "error": "seat_missing"}
                    if any(locked[number]["status"] != "free" for number in seat_numbers):
                        conn.rollback()
                        return {"ok": False, "error": "seat_taken"}

                    total = Decimal(str(trip["price"])) * len(seats)
                    cur.execute(
                        """
                        INSERT INTO bookings (user_id, trip_id, status, total_price)
                        VALUES (%s, %s, 'confirmed', %s)
                        RETURNING id, created_at
                        """,
                        (user_id, trip_id, total),
                    )
                    created = cur.fetchone()
                    for seat in seats:
                        cur.execute(
                            """
                            INSERT INTO booking_seats (
                                booking_id, seat_id, trip_id, seat_number,
                                passenger_name, status
                            )
                            VALUES (%s, %s, %s, %s, %s, 'booked')
                            """,
                            (
                                created["id"],
                                locked[seat["seat_number"]]["id"],
                                trip_id,
                                seat["seat_number"],
                                seat["passenger_name"],
                            ),
                        )
                    cur.execute(
                        """
                        UPDATE seats
                        SET status = 'booked'
                        WHERE trip_id = %s AND seat_number = ANY(%s)
                        """,
                        (trip_id, seat_numbers),
                    )
                    cur.execute(
                        """
                        UPDATE trips
                        SET seats_booked = seats_booked + %s
                        WHERE id = %s
                        """,
                        (len(seats), trip_id),
                    )
                conn.commit()
        except (UniqueViolation, CheckViolation):
            return {"ok": False, "error": "seat_taken"}
        except ForeignKeyViolation:
            return {"ok": False, "error": "user_missing"}

        booking = {
            "id": str(created["id"]),
            "user_id": str(user_id),
            "trip_id": str(trip_id),
            "status": "confirmed",
            "total_price": float(total),
            "created_at": isoformat_utc(created["created_at"]),
            "cancelled_at": None,
            "origin": trip["origin"],
            "destination": trip["destination"],
            "departure_time": isoformat_utc(trip["departure_time"]),
            "mode": trip["mode"] or "bus",
            "trip_status": trip["status"],
            "seats": [
                {
                    "seat_number": seat["seat_number"],
                    "passenger_name": seat["passenger_name"],
                    "status": "booked",
                }
                for seat in seats
            ],
        }
        return {"ok": True, "booking": self._with_codes(booking)}

    def cancel_booking(self, user_id: str, booking_id: str, *, as_admin: bool = False) -> dict:
        """
        Cancel one booking and free its seats in the same transaction.

        The trip row is locked before the seat rows, matching create_booking.
        An admin cancel skips the owner check and the departure check.
        """
        if not _is_uuid(booking_id):
            return {"ok": False, "error": "not_found"}

        try:
            with self._connection() as conn:
                with conn.cursor(row_factory=dict_row) as cur:
                    cur.execute(
                        """
                        SELECT b.id, b.user_id, b.status, b.trip_id, b.total_price,
                               b.created_at, t.departure_time, t.mode,
                               t.status AS trip_status, r.origin, r.destination
                        FROM bookings b
                        JOIN trips t ON t.id = b.trip_id
                        JOIN routes r ON r.id = t.route_id
                        WHERE b.id = %s
                        FOR UPDATE OF b, t
                        """,
                        (booking_id,),
                    )
                    booking = cur.fetchone()
                    if booking is None:
                        conn.rollback()
                        return {"ok": False, "error": "not_found"}
                    if not as_admin and str(booking["user_id"]) != str(user_id):
                        conn.rollback()
                        return {"ok": False, "error": "not_owner"}
                    if booking["status"] == "cancelled":
                        conn.rollback()
                        return {"ok": False, "error": "already_cancelled"}
                    if (
                        not as_admin
                        and as_utc(booking["departure_time"]) <= datetime.now(timezone.utc)
                    ):
                        conn.rollback()
                        return {"ok": False, "error": "departed"}

                    cur.execute(
                        """
                        SELECT seat_number, passenger_name
                        FROM booking_seats
                        WHERE booking_id = %s AND status = 'booked'
                        ORDER BY seat_number
                        FOR UPDATE
                        """,
                        (booking_id,),
                    )
                    held = cur.fetchall()
                    numbers = [row["seat_number"] for row in held]
                    if numbers:
                        cur.execute(
                            """
                            SELECT id
                            FROM seats
                            WHERE trip_id = %s AND seat_number = ANY(%s)
                            ORDER BY seat_number
                            FOR UPDATE
                            """,
                            (booking["trip_id"], numbers),
                        )
                        cur.execute(
                            """
                            UPDATE seats
                            SET status = 'free'
                            WHERE trip_id = %s AND seat_number = ANY(%s)
                            """,
                            (booking["trip_id"], numbers),
                        )
                    cur.execute(
                        """
                        UPDATE booking_seats
                        SET status = 'cancelled'
                        WHERE booking_id = %s AND status = 'booked'
                        """,
                        (booking_id,),
                    )
                    cur.execute(
                        """
                        UPDATE bookings
                        SET status = 'cancelled', cancelled_at = now()
                        WHERE id = %s
                        RETURNING cancelled_at
                        """,
                        (booking_id,),
                    )
                    cancelled_at = cur.fetchone()["cancelled_at"]
                    cur.execute(
                        """
                        UPDATE trips
                        SET seats_booked = GREATEST(seats_booked - %s, 0)
                        WHERE id = %s
                        """,
                        (len(numbers), booking["trip_id"]),
                    )
                conn.commit()
        except UniqueViolation:
            return {"ok": False, "error": "seat_taken"}

        cancelled = {
            "id": str(booking["id"]),
            "user_id": str(booking["user_id"]),
            "trip_id": str(booking["trip_id"]),
            "status": "cancelled",
            "total_price": float(booking["total_price"]),
            "created_at": isoformat_utc(booking["created_at"]),
            "cancelled_at": isoformat_utc(cancelled_at),
            "origin": booking["origin"],
            "destination": booking["destination"],
            "departure_time": isoformat_utc(booking["departure_time"]),
            "mode": booking["mode"] or "bus",
            "trip_status": booking["trip_status"],
            "seats": [
                {
                    "seat_number": row["seat_number"],
                    "passenger_name": row["passenger_name"],
                    "status": "cancelled",
                }
                for row in held
            ],
        }
        return {"ok": True, "booking": self._with_codes(cancelled)}

    def _coded(self, rows: list) -> list[dict]:
        """Attach city codes once for a page of booking rows."""
        if not isinstance(rows, list) or not rows:
            return []
        codes = self._city_codes()
        return [self._with_codes(self._normalize(row), codes) for row in rows]

    def _city_codes(self) -> dict[str, str]:
        """Map a city name to its short code. Empty when locations cannot be read."""
        try:
            result = (
                self.client.table("locations")
                .select("name, code")
                .eq("kind", "city")
                .limit(1000)
                .execute()
            )
        except Exception:
            return {}
        found = getattr(result, "data", None)
        if not isinstance(found, list):
            return {}
        codes = {}
        for row in found:
            name = str(row.get("name") or "").strip().casefold()
            code = str(row.get("code") or "").strip().upper()
            if name and code:
                codes[name] = code
        return codes

    def _with_codes(self, booking: dict, codes: dict[str, str] | None = None) -> dict:
        table = self._city_codes() if codes is None else codes
        origin = str(booking.get("origin") or "").strip().casefold()
        destination = str(booking.get("destination") or "").strip().casefold()
        booking["origin_code"] = table.get(origin, "")
        booking["destination_code"] = table.get(destination, "")
        return booking

    def _connection(self):
        if self._connect is not None:
            return self._connect()
        from app.core.db import connect

        return connect()

    def _normalize(self, row: dict) -> dict:
        trip = row.get("trips") or {}
        if isinstance(trip, list):
            trip = trip[0] if trip else {}
        route = trip.get("routes") or {}
        if isinstance(route, list):
            route = route[0] if route else {}
        seats = row.get("booking_seats") or []
        return {
            "id": str(row["id"]),
            "user_id": str(row.get("user_id") or ""),
            "trip_id": str(row.get("trip_id") or ""),
            "status": row.get("status") or "confirmed",
            "total_price": float(row.get("total_price") or 0),
            "created_at": isoformat_utc(row.get("created_at")) or "",
            "cancelled_at": isoformat_utc(row.get("cancelled_at")),
            "origin": route.get("origin") or "",
            "destination": route.get("destination") or "",
            "departure_time": isoformat_utc(trip.get("departure_time")) or "",
            "mode": trip.get("mode") or "bus",
            "trip_status": trip.get("status") or "scheduled",
            "seats": [
                {
                    "seat_number": seat.get("seat_number") or "",
                    "passenger_name": seat.get("passenger_name") or "",
                    "status": seat.get("status") or "booked",
                }
                for seat in seats
                if seat.get("seat_number")
            ],
        }


def _is_uuid(value: str) -> bool:
    try:
        UUID(str(value))
    except (ValueError, TypeError, AttributeError):
        return False
    return True
