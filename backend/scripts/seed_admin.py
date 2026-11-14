"""
Create the first admin account.

Run once during setup, from the backend/ directory:

    python -m scripts.seed_admin

Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment or backend/.env.
Uses DATABASE_URL through psycopg. The password is hashed in Postgres and
stored only in auth.users. It is not written to public.users and it is not
printed. If that auth user already exists, the password is left unchanged
and public.users.role is set to admin.
"""

import os

from dotenv import load_dotenv
from psycopg.errors import UndefinedTable

load_dotenv()

from app.core.db import connect  # noqa: E402

_FIND_USER = """
SELECT id::text
FROM auth.users
WHERE lower(email) = lower(%s)
  AND deleted_at IS NULL
LIMIT 1
"""

_INSERT_USER = """
INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    email_change_token_current,
    reauthentication_token
) VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    %s,
    extensions.crypt(%s, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('display_name', 'Admin'),
    now(),
    now(),
    '',
    '',
    '',
    '',
    '',
    ''
)
RETURNING id::text
"""

_FIND_IDENTITY = """
SELECT 1
FROM auth.identities
WHERE user_id = %s::uuid
  AND provider = 'email'
LIMIT 1
"""

_INSERT_IDENTITY = """
INSERT INTO auth.identities (
    user_id,
    provider,
    provider_id,
    identity_data,
    last_sign_in_at,
    created_at,
    updated_at
) VALUES (
    %s::uuid,
    'email',
    %s,
    jsonb_build_object('sub', %s::text, 'email', %s::text),
    now(),
    now(),
    now()
)
"""

_UPSERT_PROFILE = """
INSERT INTO public.users (id, email, display_name, role, is_active)
VALUES (%s::uuid, %s, 'Admin', 'admin', true)
ON CONFLICT (id) DO UPDATE
SET role = 'admin'
"""


def require_admin_env() -> tuple[str, str]:
    """Return the admin email and password, or stop when either is missing."""
    email = os.environ.get("ADMIN_EMAIL", "").strip()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not password:
        raise SystemExit(
            "Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env, then run this "
            "script again. Do not commit that file."
        )
    return email, password


def ensure_admin(conn, email: str, password: str) -> str:
    """
    Create the Auth user when missing, then set public.users.role to admin.

    Returns "created" or "exists". An existing password is not replaced.
    The auth.users.role column stays "authenticated". Admin is only the
    public.users.role value.
    """
    found = conn.execute(_FIND_USER, (email,)).fetchone()
    created = found is None
    if found is None:
        user_id = conn.execute(_INSERT_USER, (email, password)).fetchone()[0]
    else:
        user_id = found[0]
    identity = conn.execute(_FIND_IDENTITY, (user_id,)).fetchone()
    if identity is None:
        conn.execute(_INSERT_IDENTITY, (user_id, user_id, user_id, email))
    conn.execute(_UPSERT_PROFILE, (user_id, email))
    return "created" if created else "exists"


def main() -> None:
    email, password = require_admin_env()
    try:
        with connect() as conn:
            action = ensure_admin(conn, email, password)
    except UndefinedTable as exc:
        raise SystemExit(
            "Apply supabase/schema.sql in the Supabase SQL editor, then run "
            "this script again.\n"
            f"Original error: {exc}"
        ) from exc
    if action == "created":
        print(f"Admin created for {email}. Log in on the normal login page.")
    else:
        print(
            f"Auth user {email} already exists. Password was left unchanged "
            "and public.users.role is admin."
        )


if __name__ == "__main__":
    main()
