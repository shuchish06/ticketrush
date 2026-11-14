"""Direct Postgres connections for statements that must run in one transaction."""

from urllib.parse import urlparse

import psycopg

from app.core.config import get_settings


def connect() -> psycopg.Connection:
    """
    Open a Postgres connection using DATABASE_URL.

    Used for the booking transaction. Other queries stay on the Supabase client.
    The caller closes the connection.

    Supabase requires TLS. The direct host db.<project>.supabase.co is IPv6-only,
    so this refuses it and tells the caller to use the session pooler instead.
    """
    settings = get_settings()
    if not settings.DATABASE_URL:
        raise ValueError(
            "DATABASE_URL must be configured in the environment or backend/.env"
        )
    _reject_direct_supabase_host(settings.DATABASE_URL)
    return psycopg.connect(settings.DATABASE_URL, sslmode="require")


def _reject_direct_supabase_host(database_url: str) -> None:
    host = urlparse(database_url).hostname or ""
    if host.startswith("db.") and host.endswith(".supabase.co"):
        raise ValueError(
            "DATABASE_URL uses the direct Supabase host, which is IPv6-only. "
            "Use the session pooler: host aws-0-<region>.pooler.supabase.com, "
            "port 5432, user postgres.<project-ref>, database postgres."
        )
