"""Route repository — the only place that queries the `routes` table."""

from typing import Optional

from app.repositories.base_repository import BaseRepository


class RouteRepository(BaseRepository):
    def get_all(self) -> list[dict]:
        """Return all routes."""
        result = self.client.table("routes").select("*").execute()
        return result.data or []

    def get_by_id(self, route_id: str) -> Optional[dict]:
        """Return a single route or None."""
        result = (
            self.client.table("routes").select("*").eq("id", route_id).execute()
        )
        rows = result.data
        return rows[0] if rows else None

    def insert(self, data: dict) -> dict:
        """Insert a route and return the stored row."""
        result = self.client.table("routes").insert(data).execute()
        return result.data[0]

    def update(self, route_id: str, fields: dict) -> Optional[dict]:
        """Update the given columns and return the row, or None when it is missing."""
        result = (
            self.client.table("routes").update(fields).eq("id", route_id).execute()
        )
        rows = result.data or []
        return rows[0] if rows else None

    def delete(self, route_id: str) -> bool:
        """Remove the route row. False when that id is already gone."""
        result = self.client.table("routes").delete().eq("id", route_id).execute()
        return bool(result.data)

    def upsert(self, data: dict) -> dict:
        """Upsert a route record (used by seed script)."""
        result = (
            self.client.table("routes").upsert(data, on_conflict="id").execute()
        )
        return result.data[0]
