"""
Seed script: idempotently populate locations, routes, trips, and seats for YatraGo.

Run from the backend/ directory:
    python -m scripts.seed_data

Trip dates are rebuilt on every run. The earliest departure is the day after
tomorrow on the India calendar, so a demo tomorrow still shows upcoming trips.
"""

import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

load_dotenv()

from app.core.supabase_client import get_supabase_client  # noqa: E402
from app.repositories.location_repository import LocationRepository  # noqa: E402
from app.repositories.route_repository import RouteRepository  # noqa: E402
from app.repositories.seat_repository import SeatRepository  # noqa: E402
from app.repositories.trip_repository import TripRepository  # noqa: E402
from app.services.seat_layout import generate_seats  # noqa: E402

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
    {"id": _route_uuid("delhi-jaipur"), "origin": "Delhi", "destination": "Jaipur", "distance_km": 285, "mode": "bus"},
    {"id": _route_uuid("delhi-lucknow"), "origin": "Delhi", "destination": "Lucknow", "distance_km": 550, "mode": "bus"},
    {"id": _route_uuid("mumbai-pune"), "origin": "Mumbai", "destination": "Pune", "distance_km": 150, "mode": "bus"},
    {"id": _route_uuid("bengaluru-chennai"), "origin": "Bengaluru", "destination": "Chennai", "distance_km": 350, "mode": "bus"},
    {"id": _route_uuid("kolkata-patna"), "origin": "Kolkata", "destination": "Patna", "distance_km": 560, "mode": "bus"},
]

# Train routes use stations. A station may share a city name, but kind must be station.
TRAIN_ROUTES = [
    {"id": _route_uuid("ndls-jp"), "origin": "New Delhi", "destination": "Jaipur Junction", "distance_km": 308, "mode": "train"},
    {"id": _route_uuid("ndls-lko"), "origin": "New Delhi", "destination": "Lucknow Charbagh", "distance_km": 512, "mode": "train"},
    {"id": _route_uuid("csmt-pune"), "origin": "Mumbai CSMT", "destination": "Pune Junction", "distance_km": 192, "mode": "train"},
    {"id": _route_uuid("sbc-mas"), "origin": "KSR Bengaluru", "destination": "Chennai Central", "distance_km": 362, "mode": "train"},
    {"id": _route_uuid("hwh-pnbe"), "origin": "Howrah", "destination": "Patna Junction", "distance_km": 532, "mode": "train"},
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

STATIONS = [
    {"name": "New Delhi", "code": "NDLS"},
    {"name": "Jaipur Junction", "code": "JP"},
    {"name": "Lucknow Charbagh", "code": "LKO"},
    {"name": "Mumbai CSMT", "code": "CSMT"},
    {"name": "Pune Junction", "code": "PUNE"},
    {"name": "KSR Bengaluru", "code": "SBC"},
    {"name": "Chennai Central", "code": "MAS"},
    {"name": "Howrah", "code": "HWH"},
    {"name": "Patna Junction", "code": "PNBE"},
]

# Sleeper plus two AC coaches. Seat numbers become S1-1, B1-1, A1-1.
TRAIN_LAYOUT = {
    "coaches": [
        {"coach": "S1", "seats": 18, "vehicle_class": "sleeper"},
        {"coach": "B1", "seats": 12, "vehicle_class": "ac"},
        {"coach": "A1", "seats": 8, "vehicle_class": "ac"},
    ]
}
TRAIN_SEAT_COUNT = sum(coach["seats"] for coach in TRAIN_LAYOUT["coaches"])

# India calendar. Hour values in TRIP_SPECS are local departure hours.
IST = ZoneInfo("Asia/Kolkata")
# 2 = the day after tomorrow. A demo tomorrow still sees every trip as upcoming.
DAYS_UNTIL_FIRST_TRIP = 2

# (route_slug, price, total_seats, day_offset, hour)
# day_offset 1 is the first demo day (the day after tomorrow), then later days.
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

# Same day offsets as the buses, so train departures also start the day after tomorrow.
TRAIN_TRIP_SPECS = [
    ("ndls-jp",    850,  1, 7),
    ("ndls-jp",    920,  3, 16),
    ("ndls-jp",    780,  6, 21),
    ("ndls-lko",  1100,  1, 15),
    ("ndls-lko",  1250,  4, 22),
    ("ndls-lko",   990,  6, 6),
    ("csmt-pune",  450,  1, 6),
    ("csmt-pune",  520,  2, 18),
    ("csmt-pune",  480,  5, 11),
    ("sbc-mas",   1400,  2, 8),
    ("sbc-mas",   1550,  4, 20),
    ("sbc-mas",   1320,  7, 13),
    ("hwh-pnbe",  1600,  1, 9),
    ("hwh-pnbe",  1750,  3, 17),
    ("hwh-pnbe",  1480,  6, 23),
]


def location_rows() -> list[dict]:
    """Cities for bus routes, then stations for train routes."""
    rows = []
    seen = set()
    for route in ROUTES:
        for name in (route["origin"], route["destination"]):
            key = (name, "city")
            if key in seen:
                continue
            seen.add(key)
            rows.append({"name": name, "kind": "city", "code": CITY_CODES[name]})
    for station in STATIONS:
        rows.append({"name": station["name"], "kind": "station", "code": station["code"]})
    return rows


def seat_rows(trip: dict) -> list[dict]:
    """Bus seats are 1..N. Train seats come from the coach layout, such as S1-1."""
    layout = trip.get("seat_layout") or {}
    vehicle_class = trip.get("vehicle_class") or "seater"
    if layout.get("coaches"):
        generated = generate_seats(vehicle_class, trip["total_seats"], layout)
    else:
        generated = [
            {
                "seat_number": str(number),
                "vehicle_class": vehicle_class,
                "coach": None,
                "status": "free",
            }
            for number in range(1, int(trip["total_seats"]) + 1)
        ]
    return [{"trip_id": trip["id"], **seat} for seat in generated]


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


def _departure(day_offset: int, hour: int) -> datetime:
    """day_offset 1 is the day after tomorrow, at the given India-local hour."""
    today = datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    days_ahead = DAYS_UNTIL_FIRST_TRIP + day_offset - 1
    local_departure = (today + timedelta(days=days_ahead)).replace(
        hour=hour, minute=0, second=0, microsecond=0
    )
    return local_departure.astimezone(timezone.utc)


def _travel_minutes(distance_km: int, mode: str) -> int:
    """Road average 50 km/h, rail average 75 km/h, rounded to 15 minutes."""
    speed = 75 if mode == "train" else 50
    minutes = max(int(round((distance_km / speed) * 60)), 90)
    return int(round(minutes / 15) * 15)


def build_trips() -> list[dict]:
    routes_by_slug = {
        "delhi-jaipur": ROUTES[0],
        "delhi-lucknow": ROUTES[1],
        "mumbai-pune": ROUTES[2],
        "bengaluru-chennai": ROUTES[3],
        "kolkata-patna": ROUTES[4],
        "ndls-jp": TRAIN_ROUTES[0],
        "ndls-lko": TRAIN_ROUTES[1],
        "csmt-pune": TRAIN_ROUTES[2],
        "sbc-mas": TRAIN_ROUTES[3],
        "hwh-pnbe": TRAIN_ROUTES[4],
    }

    def timed(route_slug: str, day_offset: int, hour: int, mode: str) -> tuple[str, str]:
        departure = _departure(day_offset, hour)
        minutes = _travel_minutes(routes_by_slug[route_slug]["distance_km"], mode)
        arrival = departure + timedelta(minutes=minutes)
        return departure.isoformat(), arrival.isoformat()

    trips = []
    for route_slug, price, total_seats, day_offset, hour in TRIP_SPECS:
        departure, arrival = timed(route_slug, day_offset, hour, "bus")
        trip_slug = f"{route_slug}-day{day_offset}-h{hour}"
        trips.append({
            "id": _trip_uuid(trip_slug),
            "route_id": routes_by_slug[route_slug]["id"],
            "departure_time": departure,
            "arrival_time": arrival,
            "price": price,
            "total_seats": total_seats,
            "mode": "bus",
            "vehicle_class": "seater",
        })
    for route_slug, price, day_offset, hour in TRAIN_TRIP_SPECS:
        departure, arrival = timed(route_slug, day_offset, hour, "train")
        trip_slug = f"{route_slug}-day{day_offset}-h{hour}"
        trips.append({
            "id": _trip_uuid(trip_slug),
            "route_id": routes_by_slug[route_slug]["id"],
            "departure_time": departure,
            "arrival_time": arrival,
            "price": price,
            "total_seats": TRAIN_SEAT_COUNT,
            "mode": "train",
            "vehicle_class": "sleeper",
            "seat_layout": TRAIN_LAYOUT,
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
    places = location_rows()

    print("=== Seeding locations ===")
    try:
        for place in places:
            result = location_repo.upsert(place)
            print(
                f"  Location upserted: {result.get('name', place['name'])} "
                f"({result.get('kind', place['kind'])}) code={result.get('code', place.get('code'))}"
            )
    except Exception as exc:
        _raise_schema_hint(exc)

    print("=== Seeding routes ===")
    routes = ROUTES + TRAIN_ROUTES
    for route in routes:
        result = route_repo.upsert(route)
        print(
            f"  Route upserted: {result['origin']} -> {result['destination']} "
            f"({result.get('mode', route['mode'])}) (id={result['id']})"
        )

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
            created = seat_rows(trip)
            seat_repo.insert_many(created)
            print(f"    seats created: {len(created)}")
        except Exception as exc:
            _raise_schema_hint(exc)

    train_count = sum(1 for trip in trips if trip["mode"] == "train")
    print(
        f"\nDone. {len(places)} locations, {len(routes)} routes, "
        f"{len(trips)} trips ({train_count} trains)."
    )


if __name__ == "__main__":
    main()
