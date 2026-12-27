import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import psycopg2
from dotenv import load_dotenv
from psycopg2.extras import Json


def load_env() -> None:
    """Load environment variables from project root .env and backend/.env without clobbering existing values."""
    backend_dir = Path(__file__).resolve().parent
    root_env = backend_dir.parent / ".env"
    backend_env = backend_dir / ".env"

    if root_env.exists():
        load_dotenv(dotenv_path=root_env, override=False)
    if backend_env.exists():
        load_dotenv(dotenv_path=backend_env, override=False)


load_env()


def get_db_url() -> str:
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        raise ValueError("DATABASE_URL is missing")
    return db_url


def is_sqlite_url(db_url: str | None = None) -> bool:
    url = (db_url if db_url is not None else os.getenv("DATABASE_URL", "")).strip().lower()
    return url.startswith("sqlite:") or url == ":memory:"


def get_db_dialect() -> str:
    return "sqlite" if is_sqlite_url() else "postgres"


def _resolve_sqlite_path(db_url: str) -> str:
    if db_url == ":memory:":
        return ":memory:"
    if db_url.startswith("sqlite:///"):
        return db_url[len("sqlite:///"):]
    if db_url.startswith("sqlite://"):
        return db_url[len("sqlite://"):]
    return db_url


def _adapt_sqlite_param(value: Any) -> Any:
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    if isinstance(value, Json):
        return json.dumps(value.adapted)
    return value


class _SQLiteCursorWrapper:
    def __init__(self, cursor: sqlite3.Cursor):
        self._cur = cursor

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self._cur.close()
        return False

    def execute(self, query: str, params=None):
        sql = query.replace("%s", "?")
        if params is None:
            return self._cur.execute(sql)
        adapted = tuple(_adapt_sqlite_param(p) for p in params)
        return self._cur.execute(sql, adapted)

    def fetchone(self):
        return self._cur.fetchone()

    def fetchall(self):
        return self._cur.fetchall()

    @property
    def rowcount(self) -> int:
        return self._cur.rowcount

    @property
    def lastrowid(self):
        return self._cur.lastrowid


class _SQLiteConnectionWrapper:
    def __init__(self, conn: sqlite3.Connection):
        self._conn = conn

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type is not None:
                self._conn.rollback()
            else:
                self._conn.commit()
        finally:
            self._conn.close()
        return False

    def cursor(self) -> _SQLiteCursorWrapper:
        return _SQLiteCursorWrapper(self._conn.cursor())

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()

    def close(self) -> None:
        self._conn.close()


class _PostgresConnectionWrapper:
    def __init__(self, conn):
        self._conn = conn

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type is not None:
                self._conn.rollback()
        finally:
            self._conn.close()
        return False

    def cursor(self):
        return self._conn.cursor()

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()

    def close(self) -> None:
        self._conn.close()


def get_db_connection():
    db_url = get_db_url()
    if is_sqlite_url(db_url):
        sqlite_path = _resolve_sqlite_path(db_url)
        conn = sqlite3.connect(sqlite_path, check_same_thread=False)
        conn.execute("PRAGMA foreign_keys = ON;")
        return _SQLiteConnectionWrapper(conn)
    return _PostgresConnectionWrapper(psycopg2.connect(db_url))


def serialize_json(data: Any) -> Any:
    if get_db_dialect() == "sqlite":
        return json.dumps(data)
    return Json(data)


def deserialize_json(value: Any) -> Any:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    return value


def is_unique_violation(exc: Exception) -> bool:
    if isinstance(exc, psycopg2.errors.UniqueViolation):
        return True
    if isinstance(exc, sqlite3.IntegrityError) and "unique" in str(exc).lower():
        return True
    return False


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def parse_utc_dt(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    if isinstance(value, str):
        raw = value.strip()
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            dt = datetime.fromisoformat(raw)
        except ValueError:
            dt = datetime.strptime(raw, "%Y-%m-%d %H:%M:%S")
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    return None


def init_db() -> None:
    dialect = get_db_dialect()
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if dialect == "sqlite":
                # 1. Users table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS users (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        email VARCHAR(255) UNIQUE NOT NULL,
                        password_hash TEXT NOT NULL,
                        token_version INTEGER NOT NULL DEFAULT 1,
                        failed_login_attempts INTEGER NOT NULL DEFAULT 0,
                        locked_until TEXT NULL,
                        created_at TEXT DEFAULT CURRENT_TIMESTAMP
                    );
                """)

                # Safe backward-compatible column upgrades on existing SQLite users table
                cur.execute("PRAGMA table_info(users);")
                existing_cols = {row[1] for row in cur.fetchall()}
                if "token_version" not in existing_cols:
                    cur.execute(
                        "ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;"
                    )
                if "failed_login_attempts" not in existing_cols:
                    cur.execute(
                        "ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0;"
                    )
                if "locked_until" not in existing_cols:
                    cur.execute(
                        "ALTER TABLE users ADD COLUMN locked_until TEXT NULL;"
                    )

                # 2. Projects table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS projects (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        title VARCHAR(255) NOT NULL,
                        graph_data TEXT NOT NULL DEFAULT '{"nodes": [], "edges": []}',
                        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                    );
                """)

                # 3. Password reset codes table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS password_reset_codes (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        code_hash VARCHAR(128) NOT NULL,
                        expires_at TEXT NOT NULL,
                        attempts INTEGER NOT NULL DEFAULT 0,
                        used_at TEXT NULL,
                        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                """)
                cur.execute("""
                    CREATE INDEX IF NOT EXISTS idx_password_reset_codes_user_id
                    ON password_reset_codes(user_id);
                """)
            else:
                # 1. Users table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS users (
                        id SERIAL PRIMARY KEY,
                        email VARCHAR(255) UNIQUE NOT NULL,
                        password_hash TEXT NOT NULL,
                        token_version INTEGER NOT NULL DEFAULT 1,
                        failed_login_attempts INTEGER NOT NULL DEFAULT 0,
                        locked_until TIMESTAMPTZ NULL,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                """)

                # Safe backward-compatible column upgrades on existing PostgreSQL users table
                cur.execute("""
                    ALTER TABLE users
                    ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;
                """)
                cur.execute("""
                    ALTER TABLE users
                    ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;
                """)
                cur.execute("""
                    ALTER TABLE users
                    ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ NULL;
                """)

                # 2. Projects table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS projects (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        title VARCHAR(255) NOT NULL,
                        graph_data JSONB NOT NULL DEFAULT '{"nodes": [], "edges": []}'::jsonb,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                """)

                # 3. Password reset codes table
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS password_reset_codes (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        code_hash VARCHAR(128) NOT NULL,
                        expires_at TIMESTAMPTZ NOT NULL,
                        attempts INTEGER NOT NULL DEFAULT 0,
                        used_at TIMESTAMPTZ NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                """)
                cur.execute("""
                    CREATE INDEX IF NOT EXISTS idx_password_reset_codes_user_id
                    ON password_reset_codes(user_id);
                """)
        conn.commit()
    print(f"Database tables initialized successfully ({dialect})!")


if __name__ == "__main__":
    init_db()
