"""Location repository — the only place that queries the `locations` table."""

from app.repositories.base_repository import BaseRepository


def _is_duplicate(exc: Exception) -> bool:
    text = str(exc).lower()
    return "duplicate" in text or "23505" in text


class LocationRepository(BaseRepository):
    def list_all(self) -> list[dict]:
        """Return every location. The catalog is small; filtering happens in the service."""
        result = self.client.table("locations").select("*").execute()
        return result.data or []

    def insert(self, data: dict) -> dict | None:
        """Insert a location. None means the (name, kind) pair already exists."""
        try:
            result = self.client.table("locations").insert(data).execute()
        except Exception as exc:
            if _is_duplicate(exc):
                return None
            raise
        rows = result.data or []
        return rows[0] if rows else None

    def upsert(self, data: dict) -> dict:
        """Insert a location or leave the existing (name, kind) row in place."""
        result = (
            self.client.table("locations")
            .upsert(data, on_conflict="name,kind")
            .execute()
        )
        rows = result.data or []
        return rows[0] if rows else data
