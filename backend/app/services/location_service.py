"""Location search — no HTTP knowledge, no direct DB calls."""

from app.exceptions.errors import ConflictError
from app.schemas.location import LocationOut

MAX_RESULTS = 10


class LocationService:
    def __init__(self, location_repo):
        self.location_repo = location_repo

    def list_active(self) -> list[LocationOut]:
        """Every active city and station, sorted by name. Used by the route form."""
        rows = []
        for row in self.location_repo.list_all():
            if not row.get("is_active", True):
                continue
            if not (row.get("name") or "").strip():
                continue
            rows.append(row)
        rows.sort(key=lambda row: (row.get("name") or "").lower())
        return [self._map(row) for row in rows]

    def search(self, q: str | None, kind: str | None = None) -> list[LocationOut]:
        """
        Autocomplete cities and stations.

        Matches the name or station code, case-insensitive. Inactive rows are
        omitted. kind city is for buses and kind station is for trains. At
        most 10 results, sorted by name.
        """
        term = (q or "").strip().lower()
        wanted = (kind or "").strip().lower()
        matched = []
        for row in self.location_repo.list_all():
            if not row.get("is_active", True):
                continue
            if wanted and str(row.get("kind") or "city") != wanted:
                continue
            name = (row.get("name") or "").strip()
            if not name:
                continue
            code = (row.get("code") or "").strip()
            if term and term not in name.lower() and term not in code.lower():
                continue
            matched.append(row)

        matched.sort(key=lambda row: (row.get("name") or "").lower())
        return [self._map(row) for row in matched[:MAX_RESULTS]]

    def create(self, name: str, kind: str, code: str | None) -> LocationOut:
        """Add a city or station. The same name and kind cannot be added twice."""
        clean_name = name.strip()
        clean_code = (code or "").strip() or None
        for row in self.location_repo.list_all():
            if (row.get("name") or "").strip().lower() != clean_name.lower():
                continue
            if str(row.get("kind") or "city") == kind:
                raise ConflictError(
                    "A location with this name and kind already exists.",
                    code="LOCATION_EXISTS",
                )
        stored = self.location_repo.insert(
            {"name": clean_name, "kind": kind, "code": clean_code, "is_active": True}
        )
        if stored is None:
            raise ConflictError(
                "A location with this name and kind already exists.",
                code="LOCATION_EXISTS",
            )
        return self._map(stored)

    def _map(self, row: dict) -> LocationOut:
        code = (row.get("code") or "").strip()
        return LocationOut(
            id=str(row["id"]),
            name=str(row["name"]).strip(),
            kind=str(row.get("kind") or "city"),
            code=code or None,
        )
