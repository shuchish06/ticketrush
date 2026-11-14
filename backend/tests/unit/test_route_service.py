"""Unit tests for popular routes."""

from app.services.route_service import RouteService


class FakeRouteRepository:
    def __init__(self, rows):
        self.rows = rows

    def get_all(self):
        return list(self.rows)


class FakeTripRepository:
    def __init__(self, rows):
        self.rows = rows

    def list_id_and_route(self):
        return list(self.rows)


class FakeBookingRepository:
    def __init__(self, trip_ids):
        self.trip_ids = trip_ids

    def list_confirmed_trip_ids(self):
        return list(self.trip_ids)


def _service(routes, trips, booking_trip_ids):
    return RouteService(
        route_repo=FakeRouteRepository(routes),
        trip_repo=FakeTripRepository(trips),
        booking_repo=FakeBookingRepository(booking_trip_ids),
    )


def test_popular_routes_rank_by_confirmed_bookings():
    routes = [
        {"id": "r1", "origin": "Delhi", "destination": "Jaipur", "distance_km": 280, "mode": "bus", "is_active": True},
        {"id": "r2", "origin": "Mumbai", "destination": "Pune", "distance_km": 150, "mode": "train", "is_active": True},
    ]
    trips = [
        {"id": "t1", "route_id": "r1"},
        {"id": "t2", "route_id": "r2"},
    ]
    service = _service(routes, trips, ["t2", "t2", "t1"])
    popular = service.get_popular()
    assert [row.id for row in popular] == ["r2", "r1"]
    assert popular[0].booking_count == 2
    assert popular[0].mode == "train"
    assert popular[1].booking_count == 1


def test_popular_routes_skip_inactive_and_unknown_trips():
    routes = [
        {"id": "gone", "origin": "Old", "destination": "Town", "distance_km": 10, "is_active": False},
        {"id": "live", "origin": "Delhi", "destination": "Lucknow", "distance_km": 550, "is_active": True},
    ]
    service = _service(routes, [{"id": "t-live", "route_id": "live"}], ["missing-trip", "t-live"])
    popular = service.get_popular()
    assert [row.id for row in popular] == ["live"]
    assert popular[0].booking_count == 1
    assert popular[0].mode == "bus"


def test_popular_routes_break_ties_by_name_and_cap_at_ten():
    routes = [
        {
            "id": f"r{index:02d}",
            "origin": f"City {index:02d}",
            "destination": "End",
            "distance_km": 10,
            "is_active": True,
        }
        for index in range(12, 0, -1)
    ]
    popular = _service(routes, [], []).get_popular()
    assert len(popular) == 10
    assert popular[0].origin == "City 01"
    assert all(row.booking_count == 0 for row in popular)
