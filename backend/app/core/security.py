"""Token verification using PyJWT with JWKS (ES256/RS256) and optional HS256 fallback."""

import ssl
import certifi
import jwt
from jwt import PyJWKClient, PyJWKClientError

from app.core.config import get_settings
from app.exceptions.errors import UnauthorizedError

# Lazily initialized JWKS client (cached internally by PyJWKClient)
_jwks_client: PyJWKClient | None = None


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        settings = get_settings()
        jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        # Configure SSL context with certifi's CA bundle to avoid macOS certificate trust errors
        ssl_context = ssl.create_default_context(cafile=certifi.where())
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, ssl_context=ssl_context)
    return _jwks_client


def _extract_claims(payload: dict) -> dict:
    """
    Extract identity from a decoded JWT payload.

    Role and is_active live on public.users. The token only identifies who
    is calling. display_name here is the signup metadata, used only when the
    profile row is first created.
    """
    user_metadata = payload.get("user_metadata") or {}
    return {
        "uid": payload.get("sub"),
        "email": payload.get("email", ""),
        "display_name": user_metadata.get("display_name"),
    }


def verify_token(token: str) -> dict:
    """
    Verify a Supabase JWT access token.

    Primary:  JWKS-based ES256/RS256 verification.
    Fallback: HS256 with SUPABASE_JWT_SECRET when configured.

    Returns a dict with uid, email, and display_name.
    Raises UnauthorizedError on any failure.
    """
    settings = get_settings()

    # --- Primary: JWKS (asymmetric) ---
    try:
        jwks_client = _get_jwks_client()
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            options={"verify_exp": True},
        )
        return _extract_claims(payload)
    except PyJWKClientError as exc:
        # Network / fetch error from JWKS endpoint
        if settings.SUPABASE_JWT_SECRET is None:
            raise UnauthorizedError(f"Failed to fetch JWKS keys: {exc}") from exc
        # Fall through to HS256 fallback
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Token has expired.")
    except jwt.InvalidAudienceError:
        raise UnauthorizedError("Token has invalid audience.")
    except jwt.DecodeError:
        # Possibly HS256 token; fall through to fallback if secret available
        if settings.SUPABASE_JWT_SECRET is None:
            raise UnauthorizedError("Token signature verification failed.")
    except jwt.PyJWTError as exc:
        raise UnauthorizedError(f"Token validation failed: {exc}") from exc

    # --- Fallback: HS256 ---
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
                options={"verify_exp": True},
            )
            return _extract_claims(payload)
        except jwt.ExpiredSignatureError:
            raise UnauthorizedError("Token has expired.")
        except jwt.InvalidAudienceError:
            raise UnauthorizedError("Token has invalid audience.")
        except jwt.PyJWTError as exc:
            raise UnauthorizedError(f"Token validation failed: {exc}") from exc

    raise UnauthorizedError("Token signature verification failed.")
