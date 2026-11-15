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


def test_list_routes_includes_all_active_routes_and_trip_counts():
    routes = [
        {"id": f"r{i}", "origin": f"City {i:02d}", "destination": "End", "distance_km": 100, "mode": "bus", "is_active": True}
        for i in range(1, 16)
    ]
    trips = [{"id": "t1", "route_id": "r1"}, {"id": "t2", "route_id": "r1"}]
    bookings = ["t1"]  # r1 has 1 booking, 2 trips; others have 0 bookings, 0 trips
    service = _service(routes, trips, bookings)

    all_routes = service.list_routes(limit=50)
    assert len(all_routes) == 15
    assert all_routes[0].id == "r1"
    assert all_routes[0].booking_count == 1
    assert all_routes[0].trip_count == 2
    # Newly created route with 0 bookings is included!
    assert any(r.id == "r15" for r in all_routes)


def test_list_routes_filters_by_mode():
    routes = [
        {"id": "r1", "origin": "Delhi", "destination": "Jaipur", "mode": "bus", "is_active": True},
        {"id": "r2", "origin": "Mumbai", "destination": "Pune", "mode": "train", "is_active": True},
        {"id": "r3", "origin": "Chennai", "destination": "Bengaluru", "mode": "bus", "is_active": True},
    ]
    service = _service(routes, [], [])
    trains = service.list_routes(mode="train")
    assert len(trains) == 1
    assert trains[0].id == "r2"

    buses = service.list_routes(mode="bus")
    assert len(buses) == 2
    assert {b.id for b in buses} == {"r1", "r3"}


def test_list_routes_sort_alphabetical():
    routes = [
        {"id": "r1", "origin": "Mumbai", "destination": "Pune", "mode": "bus", "is_active": True},
        {"id": "r2", "origin": "Agra", "destination": "Delhi", "mode": "bus", "is_active": True},
    ]
    service = _service(routes, [], [])
    alpha = service.list_routes(sort="alphabetical")
    assert [r.origin for r in alpha] == ["Agra", "Mumbai"]

