"""Admin seed writes through psycopg and does not replace an existing password."""

import pytest

from scripts.seed_admin import ensure_admin, require_admin_env


class FakeConn:
    def __init__(self, existing_id=None, has_identity=False):
        self.existing_id = existing_id
        self.has_identity = has_identity
        self.calls = []

    def execute(self, query, params=None):
        self.calls.append((query, params))
        parent = self

        class Result:
            def fetchone(_self):
                if "FROM auth.users" in query:
                    if parent.existing_id is None:
                        return None
                    return (parent.existing_id,)
                if "RETURNING id" in query:
                    return ("new-id",)
                if "FROM auth.identities" in query:
                    if parent.has_identity:
                        return (1,)
                    return None
                return None

        return Result()


def test_require_admin_env_rejects_missing_values(monkeypatch):
    monkeypatch.delenv("ADMIN_EMAIL", raising=False)
    monkeypatch.delenv("ADMIN_PASSWORD", raising=False)
    with pytest.raises(SystemExit):
        require_admin_env()


def test_existing_auth_user_keeps_password_and_becomes_admin():
    conn = FakeConn(existing_id="u1", has_identity=True)
    action = ensure_admin(conn, "admin@example.com", "do-not-send")
    assert action == "exists"
    sql = " ".join(query for query, _params in conn.calls)
    assert "extensions.crypt" not in sql
    assert all(
        "do-not-send" not in (params or ())
        for _query, params in conn.calls
    )
    profile_sql, profile_params = conn.calls[-1]
    assert "SET role = 'admin'" in profile_sql
    assert profile_params == ("u1", "admin@example.com")


def test_missing_auth_user_is_hashed_in_postgres_and_inserted_as_admin():
    conn = FakeConn()
    action = ensure_admin(conn, "admin@example.com", "a-long-password")
    assert action == "created"
    insert_sql, insert_params = conn.calls[1]
    assert "extensions.crypt(%s, extensions.gen_salt('bf'))" in insert_sql
    assert "'authenticated'" in insert_sql
    assert "a-long-password" not in insert_sql
    assert insert_params == ("admin@example.com", "a-long-password")
    identity_sql, identity_params = conn.calls[3]
    assert "auth.identities" in identity_sql
    assert identity_params == ("new-id", "new-id", "new-id", "admin@example.com")
    profile_sql, profile_params = conn.calls[4]
    assert "public.users" in profile_sql
    assert "'admin'" in profile_sql
    assert profile_params == ("new-id", "admin@example.com")
