"""Admin location, route, and trip rules with fake repositories."""

from datetime import datetime, timezone

import pytest

from app.exceptions.errors import BadRequestError, ConflictError, NotFoundError
from app.schemas.admin import AdminTripCreate, SeatLayout
from app.services.admin_route_service import AdminRouteService
from app.services.admin_trip_service import AdminTripService
from app.services.location_service import LocationService
from app.services.seat_layout import generate_seats


NOW = datetime(2026, 6, 1, tzinfo=timezone.utc)


def test_bus_layout_numbers_rows():
    seats = generate_seats("seater", 8, {"pattern": "2+2", "rows": 2})
    assert [seat["seat_number"] for seat in seats] == [
        "1A", "1B", "1C", "1D", "2A", "2B", "2C", "2D",
    ]


def test_coach_layout_must_match_total_seats():
    with pytest.raises(Exception) as caught:
        generate_seats("SL", 10, {"coaches": [{"coach": "S1", "seats": 8}]})
    assert caught.value.code == "LAYOUT_MISMATCH"


class FakeLocations:
    def __init__(self, rows):
        self.rows = rows
        self.inserted = None

    def list_all(self):
        return self.rows

    def insert(self, data):
        self.inserted = data
        return {"id": "loc-1", **data}


def test_location_name_and_kind_must_be_unique():
    repo = FakeLocations([{"id": "loc-1", "name": "Delhi", "kind": "city", "is_active": True}])
    service = LocationService(location_repo=repo)
    with pytest.raises(ConflictError) as caught:
        service.create("delhi", "city", None)
    assert caught.value.code == "LOCATION_EXISTS"


class FakeRoutes:
    def __init__(self, rows):
        self.rows = {row["id"]: row for row in rows}
        self.updates = []

    def get_all(self):
        return list(self.rows.values())

    def get_by_id(self, route_id):
        return self.rows.get(route_id)

    def insert(self, data):
        stored = {"id": "route-new", **data}
        self.rows[stored["id"]] = stored
        return stored

    def update(self, route_id, fields):
        self.updates.append(fields)
        row = self.rows[route_id]
        row.update(fields)
        return row

    def delete(self, route_id):
        return self.rows.pop(route_id, None) is not None


class FakeTrips:
    def __init__(self, rows):
        self.rows = rows
        self.schedule = None
        self.created = None

    def get_all_with_routes(self):
        return self.rows

    def get_by_id_with_route(self, trip_id):
        for row in self.rows:
            if row["id"] == trip_id:
                return row
        return None

    def update_schedule(self, trip_id, fields):
        self.schedule = fields
        row = self.get_by_id_with_route(trip_id)
        row.update(fields)
        return row

    def create_with_seats(self, trip, seats):
        self.created = (trip, seats)
        return {
            "ok": True,
            "trip": {
                "id": "trip-new",
                "route_id": trip["route_id"],
                "origin": "Delhi",
                "destination": "Agra",
                "distance_km": 200,
                "mode": trip["mode"],
                "vehicle_class": trip["vehicle_class"],
                "departure_time": trip["departure_time"],
                "arrival_time": trip["arrival_time"],
                "price": trip["price"],
                "total_seats": trip["total_seats"],
                "seats_booked": 0,
                "status": "scheduled",
                "seat_layout": trip["seat_layout"],
            },
        }

    def cancel_with_bookings(self, trip_id):
        return {"ok": True, "bookings_cancelled": 2}


class FakeBookings:
    def __init__(self, rows):
        self.rows = rows

    def list_for_trip(self, trip_id):
        return self.rows


def test_deactivate_rejects_a_future_trip():
    routes = FakeRoutes([
        {"id": "route-1", "origin": "Delhi", "destination": "Agra", "distance_km": 200, "mode": "bus", "is_active": True}
    ])
    trips = FakeTrips([
        {
            "id": "trip-1",
            "route_id": "route-1",
            "status": "scheduled",
            "departure_time": "2026-07-01T10:00:00+00:00",
        }
    ])
    service = AdminRouteService(routes, trips, now=lambda: NOW)
    with pytest.raises(ConflictError) as caught:
        service.deactivate("route-1")
    assert caught.value.code == "ROUTE_HAS_FUTURE_TRIPS"


def test_deactivate_allows_a_past_trip():
    routes = FakeRoutes([
        {"id": "route-1", "origin": "Delhi", "destination": "Agra", "distance_km": 200, "mode": "bus", "is_active": True}
    ])
    trips = FakeTrips([
        {
            "id": "trip-1",
            "route_id": "route-1",
            "status": "scheduled",
            "departure_time": "2026-01-01T10:00:00+00:00",
        }
    ])
    service = AdminRouteService(routes, trips, now=lambda: NOW)
    result = service.deactivate("route-1")
    assert result.is_active is False


def test_same_origin_and_destination_rejected():
    service = AdminRouteService(FakeRoutes([]), FakeTrips([]))
    with pytest.raises(BadRequestError) as caught:
        service.create("Delhi", "delhi", 10, "bus")
    assert caught.value.code == "SAME_PLACE"


def test_activate_restores_a_route():
    routes = FakeRoutes([
        {"id": "route-1", "origin": "Delhi", "destination": "Agra", "distance_km": 200, "mode": "bus", "is_active": False}
    ])
    result = AdminRouteService(routes, FakeTrips([])).activate("route-1")
    assert result.is_active is True


def test_delete_keeps_a_route_that_has_trips_and_removes_one_that_does_not():
    routes = FakeRoutes([
        {"id": "used", "origin": "Delhi", "destination": "Agra", "distance_km": 200, "mode": "bus", "is_active": True},
        {"id": "free", "origin": "Mumbai", "destination": "Pune", "distance_km": 150, "mode": "bus", "is_active": False},
    ])
    trips = FakeTrips([
        {"id": "trip-1", "route_id": "used", "status": "cancelled", "departure_time": "2026-01-01T10:00:00+00:00"}
    ])
    result = AdminRouteService(routes, trips).delete_routes(["used", "free", "missing"])
    assert result.deleted == ["free"]
    assert [item.code for item in result.blocked] == ["ROUTE_HAS_TRIPS", "ROUTE_NOT_FOUND"]
    assert "free" not in routes.rows
    assert "used" in routes.rows


def test_route_places_must_be_existing_locations():
    locations = FakeLocations([
        {"id": "loc-1", "name": "Delhi", "kind": "city", "is_active": True},
        {"id": "loc-2", "name": "Agra", "kind": "city", "is_active": True},
    ])
    service = AdminRouteService(FakeRoutes([]), FakeTrips([]), locations)
    with pytest.raises(BadRequestError) as caught:
        service.create("Delhi", "Nowhere", 10, "bus")
    assert caught.value.code == "LOCATION_NOT_FOUND"
    created = service.create("delhi", "agra", 200, "bus")
    assert created.origin == "Delhi"
    assert created.destination == "Agra"


def test_bus_route_rejects_a_station_and_train_route_rejects_a_city():
    cities = FakeLocations([
        {"id": "delhi", "name": "Delhi", "kind": "city", "is_active": True},
        {"id": "agra", "name": "Agra", "kind": "city", "is_active": True},
    ])
    with pytest.raises(BadRequestError) as city_on_train:
        AdminRouteService(FakeRoutes([]), FakeTrips([]), cities).create("Delhi", "Agra", 200, "train")
    assert city_on_train.value.code == "LOCATION_WRONG_KIND"

    stations = FakeLocations([
        {"id": "delhi", "name": "Delhi", "kind": "station", "is_active": True},
        {"id": "agra", "name": "Agra", "kind": "station", "is_active": True},
    ])
    with pytest.raises(BadRequestError) as station_on_bus:
        AdminRouteService(FakeRoutes([]), FakeTrips([]), stations).create("Delhi", "Agra", 200, "bus")
    assert station_on_bus.value.code == "LOCATION_WRONG_KIND"

    created = AdminRouteService(FakeRoutes([]), FakeTrips([]), stations).create("Delhi", "Agra", 200, "train")
    assert created.mode == "train"
    assert created.origin == "Delhi"


def test_price_update_touches_only_the_trip():
    trip = {
        "id": "trip-1",
        "route_id": "route-1",
        "status": "scheduled",
        "departure_time": "2026-07-01T10:00:00+00:00",
        "arrival_time": "2026-07-01T16:00:00+00:00",
        "price": 500,
        "total_seats": 40,
        "seats_booked": 2,
        "mode": "bus",
        "vehicle_class": "seater",
        "seat_layout": {"pattern": "2+2"},
        "routes": {"origin": "Delhi", "destination": "Agra", "distance_km": 200},
    }
    trips = FakeTrips([trip])
    service = AdminTripService(trips, FakeBookings([]))
    updated = service.update("trip-1", None, None, 650)
    assert trips.schedule == {"price": 650}
    assert "total_price" not in trips.schedule
    assert updated.price == 650


def test_create_trip_generates_every_seat():
    trips = FakeTrips([])
    service = AdminTripService(trips, FakeBookings([]))
    payload = AdminTripCreate(
        route_id="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
        mode="bus",
        vehicle_class="seater",
        departure_time="2026-07-01T10:00:00Z",
        arrival_time="2026-07-01T16:00:00Z",
        price=499,
        total_seats=4,
        seat_layout=SeatLayout(pattern="2+2", rows=1),
    )
    created = service.create(payload)
    trip, seats = trips.created
    assert created.status == "scheduled"
    assert [seat["seat_number"] for seat in seats] == ["1A", "1B", "1C", "1D"]
    assert trip["total_seats"] == 4


def test_summary_ignores_cancelled_bookings():
    trip = {
        "id": "trip-1",
        "total_seats": 10,
        "routes": {"origin": "Delhi", "destination": "Agra", "distance_km": 200},
    }
    bookings = FakeBookings([
        {"status": "confirmed", "total_price": 200, "seats": [{"status": "booked"}, {"status": "booked"}]},
        {"status": "cancelled", "total_price": 100, "seats": [{"status": "cancelled"}]},
    ])
    summary = AdminTripService(FakeTrips([trip]), bookings).summary("trip-1")
    assert summary.sold == 2
    assert summary.remaining == 8
    assert summary.revenue == 200


def test_delete_trip_reports_removed_bookings():
    class Repo:
        def delete_permanently(self, trip_id):
            assert trip_id == "trip-1"
            return {"ok": True, "bookings_removed": 2}

    result = AdminTripService(Repo(), FakeBookings([])).delete("trip-1")
    assert result.trip_id == "trip-1"
    assert result.bookings_removed == 2


def test_admin_get_trip_and_passengers_with_paid():
    trip = {
        "id": "trip-detail-1",
        "route_id": "r-1",
        "mode": "bus",
        "vehicle_class": "seater",
        "departure_time": "2026-07-01T10:00:00+00:00",
        "arrival_time": "2026-07-01T16:00:00+00:00",
        "price": 500,
        "total_seats": 20,
        "seats_booked": 2,
        "status": "scheduled",
        "routes": {"origin": "Delhi", "destination": "Lucknow", "distance_km": 550},
    }
    bookings = FakeBookings([
        {
            "id": "b-1",
            "user_id": "u-1",
            "status": "confirmed",
            "total_price": 1000,
            "seats": [
                {"seat_number": "1A", "passenger_name": "Alice", "status": "booked"},
                {"seat_number": "1B", "passenger_name": "Bob", "status": "booked"},
            ],
        }
    ])
    service = AdminTripService(FakeTrips([trip]), bookings, now=lambda: NOW)

    # 1. get_trip returns full details
    fetched = service.get_trip("trip-detail-1")
    assert fetched.id == "trip-detail-1"
    assert fetched.origin == "Delhi"
    assert fetched.destination == "Lucknow"
    assert fetched.vehicle_class == "seater"
    assert fetched.status == "scheduled"
    assert fetched.arrival_time == "2026-07-01T16:00:00+00:00"

    # 2. passengers returns paid per seat
    page = service.passengers("trip-detail-1", 1, 20)
    assert page.total == 2
    assert page.items[0].passenger_name == "Alice"
    assert page.items[0].paid == 500.0
    assert page.items[1].passenger_name == "Bob"
    assert page.items[1].paid == 500.0


def test_missing_route_on_update():
    service = AdminRouteService(FakeRoutes([]), FakeTrips([]))
    with pytest.raises(NotFoundError):
        service.update("missing", "Pune", None, None, None)


def test_list_trips_dynamic_departed_status_and_counts():
    raw_trips = [
        # Past trip -> departed
        {
            "id": "trip-past",
            "route_id": "r-1",
            "mode": "bus",
            "departure_time": "2026-05-01T10:00:00+00:00",
            "status": "scheduled",
            "routes": {"origin": "Delhi", "destination": "Jaipur", "distance_km": 280},
        },
        # Future trip -> scheduled
        {
            "id": "trip-future",
            "route_id": "r-1",
            "mode": "bus",
            "departure_time": "2026-07-01T10:00:00+00:00",
            "status": "scheduled",
            "routes": {"origin": "Delhi", "destination": "Jaipur", "distance_km": 280},
        },
        # Cancelled past trip -> cancelled
        {
            "id": "trip-canc",
            "route_id": "r-1",
            "mode": "bus",
            "departure_time": "2026-04-01T10:00:00+00:00",
            "status": "cancelled",
            "routes": {"origin": "Delhi", "destination": "Jaipur", "distance_km": 280},
        },
    ]
    service = AdminTripService(FakeTrips(raw_trips), FakeBookings([]), now=lambda: NOW)

    # 1. Fetch all: counts should reflect all statuses
    page_all = service.list_trips(page=1, limit=10, mode=None, status=None, route_id=None, on_date=None)
    assert page_all.total == 3
    assert page_all.status_counts.all == 3
    assert page_all.status_counts.departed == 1
    assert page_all.status_counts.scheduled == 1
    assert page_all.status_counts.cancelled == 1

    # 2. Filter by departed
    page_departed = service.list_trips(page=1, limit=10, mode=None, status="departed", route_id=None, on_date=None)
    assert page_departed.total == 1
    assert page_departed.items[0].id == "trip-past"
    assert page_departed.items[0].status == "departed"
    # status_counts still reflect the full scope
    assert page_departed.status_counts.departed == 1
    assert page_departed.status_counts.scheduled == 1

    # 3. Filter by scheduled
    page_scheduled = service.list_trips(page=1, limit=10, mode=None, status="scheduled", route_id=None, on_date=None)
    assert page_scheduled.total == 1
    assert page_scheduled.items[0].id == "trip-future"
    assert page_scheduled.items[0].status == "scheduled"
