from supabase import create_client, Client

from app.core.config import get_settings

_client: Client | None = None


def get_supabase_client() -> Client:
    """Return the singleton Supabase service-role client, creating it on first call."""
    global _client
    if _client is None:
        settings = get_settings()
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
            raise ValueError(
                "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in environment or backend/.env"
            )
        _client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
    return _client
