"""Unit tests for location autocomplete."""

from app.services.location_service import LocationService


class FakeLocationRepository:
    def __init__(self, rows):
        self.rows = rows

    def list_all(self):
        return list(self.rows)


def _service(rows):
    return LocationService(location_repo=FakeLocationRepository(rows))


def test_search_matches_name_case_insensitively():
    service = _service(
        [
            {"id": "1", "name": "Delhi", "kind": "city", "code": None, "is_active": True},
            {"id": "2", "name": "Jaipur", "kind": "city", "code": "JP", "is_active": True},
        ]
    )
    names = [row.name for row in service.search("  DEL ")]
    assert names == ["Delhi"]


def test_search_matches_station_code():
    service = _service(
        [
            {"id": "2", "name": "Jaipur", "kind": "station", "code": "JP", "is_active": True},
        ]
    )
    results = service.search("jp")
    assert len(results) == 1
    assert results[0].code == "JP"
    assert results[0].kind == "station"


def test_search_skips_inactive_and_blank_names():
    service = _service(
        [
            {"id": "1", "name": "Delhi", "kind": "city", "is_active": False},
            {"id": "2", "name": "   ", "kind": "city", "is_active": True},
            {"id": "3", "name": "Mumbai", "kind": "city", "is_active": True},
        ]
    )
    results = service.search(None)
    assert [row.name for row in results] == ["Mumbai"]


def test_search_sorts_and_caps_at_ten():
    rows = [
        {"id": str(index), "name": f"City {index:02d}", "kind": "city", "is_active": True}
        for index in range(12, 0, -1)
    ]
    results = _service(rows).search("")
    assert len(results) == 10
    assert results[0].name == "City 01"
    assert results[-1].name == "City 10"


def test_search_kind_keeps_cities_off_train_results():
    service = _service(
        [
            {"id": "1", "name": "Delhi", "kind": "city", "is_active": True},
            {"id": "2", "name": "Delhi Junction", "kind": "station", "code": "DLI", "is_active": True},
        ]
    )
    assert [row.kind for row in service.search("del", "station")] == ["station"]
    assert [row.kind for row in service.search("del", "city")] == ["city"]


def test_search_blank_code_is_null():
    service = _service(
        [{"id": "1", "name": "Pune", "kind": "city", "code": "  ", "is_active": True}]
    )
    assert service.search("pune")[0].code is None
