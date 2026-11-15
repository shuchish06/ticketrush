"""
Seed script: idempotently populate locations, routes, trips, and seats for YatraGo.

Run from the backend/ directory:
    python -m scripts.seed_data
"""

import uuid
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv

load_dotenv()

from app.core.supabase_client import get_supabase_client  # noqa: E402
from app.repositories.location_repository import LocationRepository  # noqa: E402
from app.repositories.route_repository import RouteRepository  # noqa: E402
from app.repositories.seat_repository import SeatRepository  # noqa: E402
from app.repositories.trip_repository import TripRepository  # noqa: E402

# ---------------------------------------------------------------------------
# Deterministic UUID helpers
# ---------------------------------------------------------------------------

def _route_uuid(slug: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"ticketrush:route:{slug}"))


def _trip_uuid(slug: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"ticketrush:trip:{slug}"))


# ---------------------------------------------------------------------------
# Seed data definitions
# ---------------------------------------------------------------------------

ROUTES = [
    {"id": _route_uuid("delhi-jaipur"),    "origin": "Delhi",     "destination": "Jaipur",   "distance_km": 285},
    {"id": _route_uuid("delhi-lucknow"),   "origin": "Delhi",     "destination": "Lucknow",  "distance_km": 550},
    {"id": _route_uuid("mumbai-pune"),     "origin": "Mumbai",    "destination": "Pune",     "distance_km": 150},
    {"id": _route_uuid("bengaluru-chennai"), "origin": "Bengaluru", "destination": "Chennai", "distance_km": 350},
    {"id": _route_uuid("kolkata-patna"),   "origin": "Kolkata",   "destination": "Patna",    "distance_km": 560},
]

# Short codes for the seeded cities. Rerun updates the existing location rows.
CITY_CODES = {
    "Delhi": "DEL",
    "Jaipur": "JAI",
    "Lucknow": "LKO",
    "Mumbai": "BOM",
    "Pune": "PNQ",
    "Bengaluru": "BLR",
    "Chennai": "MAA",
    "Kolkata": "CCU",
    "Patna": "PAT",
}

# (route_slug, price, total_seats, day_offset, hour)
TRIP_SPECS = [
    # Delhi - Jaipur
    ("delhi-jaipur",     299,  50, 1, 6),
    ("delhi-jaipur",     349,  45, 3, 9),
    ("delhi-jaipur",     279,  60, 5, 14),
    # Delhi - Lucknow
    ("delhi-lucknow",    599,  40, 1, 7),
    ("delhi-lucknow",    649,  40, 4, 11),
    ("delhi-lucknow",    549,  50, 6, 16),
    # Mumbai - Pune
    ("mumbai-pune",      199,  55, 1, 5),
    ("mumbai-pune",      249,  50, 2, 8),
    ("mumbai-pune",      219,  60, 5, 13),
    # Bengaluru - Chennai
    ("bengaluru-chennai", 799, 45, 2, 7),
    ("bengaluru-chennai", 849, 40, 4, 10),
    ("bengaluru-chennai", 749, 55, 7, 15),
    # Kolkata - Patna
    ("kolkata-patna",   1199,  40, 1, 6),
    ("kolkata-patna",   1299,  42, 3, 9),
    ("kolkata-patna",   1099,  48, 6, 12),
]


def location_rows() -> list[dict]:
    """One city row per distinct origin and destination, in first-seen order."""
    rows = []
    seen = set()
    for route in ROUTES:
        for name in (route["origin"], route["destination"]):
            if name in seen:
                continue
            seen.add(name)
            rows.append({"name": name, "kind": "city", "code": CITY_CODES[name]})
    return rows


def seat_rows(trip_id: str, total_seats: int, vehicle_class: str) -> list[dict]:
    """Number seats 1..total_seats. Layout-based generation comes with trip creation."""
    return [
        {
            "trip_id": trip_id,
            "seat_number": str(number),
            "vehicle_class": vehicle_class,
            "status": "free",
        }
        for number in range(1, int(total_seats) + 1)
    ]


def _missing_schema(exc: Exception) -> bool:
    text = str(exc).lower()
    return (
        "does not exist" in text
        or "could not find the table" in text
        or "schema cache" in text
        or "pgrst205" in text
    )


def _raise_schema_hint(exc: Exception) -> None:
    if _missing_schema(exc):
        raise SystemExit(
            "Apply supabase/schema.sql in the Supabase SQL editor, then run this script again.\n"
            f"Original error: {exc}"
        ) from exc
    raise exc


def location_rows() -> list[dict]:
    """One city row per distinct origin and destination, in first-seen order."""
    rows = []
    seen = set()
    for route in ROUTES:
        for name in (route["origin"], route["destination"]):
            if name in seen:
                continue
            seen.add(name)
            rows.append({"name": name, "kind": "city", "code": CITY_CODES[name]})
    return rows


def seat_rows(trip_id: str, total_seats: int, vehicle_class: str) -> list[dict]:
    """Number seats 1..total_seats. Layout-based generation comes with trip creation."""
    return [
        {
            "trip_id": trip_id,
            "seat_number": str(number),
            "vehicle_class": vehicle_class,
            "status": "free",
        }
        for number in range(1, int(total_seats) + 1)
    ]


def _missing_schema(exc: Exception) -> bool:
    text = str(exc).lower()
    return (
        "does not exist" in text
        or "could not find the table" in text
        or "schema cache" in text
        or "pgrst205" in text
    )


def _raise_schema_hint(exc: Exception) -> None:
    if _missing_schema(exc):
        raise SystemExit(
            "Apply supabase/schema.sql in the Supabase SQL editor, then run this script again.\n"
            f"Original error: {exc}"
        ) from exc
    raise exc


def build_trips() -> list[dict]:
    now = datetime.now(tz=timezone.utc)
    route_map = {r["id"]: r for r in ROUTES}
    slug_to_route_id = {
        "delhi-jaipur":      _route_uuid("delhi-jaipur"),
        "delhi-lucknow":     _route_uuid("delhi-lucknow"),
        "mumbai-pune":       _route_uuid("mumbai-pune"),
        "bengaluru-chennai": _route_uuid("bengaluru-chennai"),
        "kolkata-patna":     _route_uuid("kolkata-patna"),
    }

    trips = []
    for route_slug, price, total_seats, day_offset, hour in TRIP_SPECS:
        departure = (now + timedelta(days=day_offset)).replace(
            hour=hour, minute=0, second=0, microsecond=0
        )
        trip_slug = f"{route_slug}-day{day_offset}-h{hour}"
        trips.append({
            "id": _trip_uuid(trip_slug),
            "route_id": slug_to_route_id[route_slug],
            "departure_time": departure.isoformat(),
            "price": price,
            "total_seats": total_seats,
            "seats_booked": 0,
        })
    return trips


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    client = get_supabase_client()
    location_repo = LocationRepository(client)
    route_repo = RouteRepository(client)
    trip_repo = TripRepository(client)
    seat_repo = SeatRepository(client)
    cities = location_rows()

    print("=== Seeding locations ===")
    try:
        for city in cities:
            result = location_repo.upsert(city)
            print(
                f"  Location upserted: {result.get('name', city['name'])} "
                f"({result.get('kind', city['kind'])}) code={result.get('code', city.get('code'))}"
            )
    except Exception as exc:
        _raise_schema_hint(exc)

    print("=== Seeding routes ===")
    for route in ROUTES:
        result = route_repo.upsert(route)
        print(f"  Route upserted: {result['origin']} -> {result['destination']} (id={result['id']})")

    print("\n=== Seeding trips ===")
    trips = build_trips()
    for trip in trips:
        result = trip_repo.upsert(trip)
        print(
            f"  Trip upserted: id={result['id']} route_id={result['route_id']} "
            f"departure={result['departure_time']} price={result['price']}"
        )
        try:
            existing = seat_repo.list_by_trip(result["id"])
            if existing:
                print(f"    seats already present: {len(existing)}")
                continue
            created = seat_rows(
                result["id"],
                result["total_seats"],
                result.get("vehicle_class") or "seater",
            )
            seat_repo.insert_many(created)
            print(f"    seats created: {len(created)}")
        except Exception as exc:
            _raise_schema_hint(exc)

    print(f"\nDone. {len(cities)} locations, {len(ROUTES)} routes, {len(trips)} trips seeded.")


if __name__ == "__main__":
    main()
