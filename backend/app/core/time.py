"""UTC helpers for trip and booking times."""

from datetime import datetime, timezone


def as_utc(value: datetime | str) -> datetime:
    """Parse a database or API timestamp and return an aware UTC datetime."""
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def isoformat_utc(value: datetime | str | None) -> str | None:
    """Serialize a timestamp as ISO 8601 UTC. None stays None."""
    if value is None or value == "":
        return None
    return as_utc(value).isoformat()
