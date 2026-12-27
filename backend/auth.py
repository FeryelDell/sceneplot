import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from database import get_db_connection, load_env

load_env()

JWT_SECRET = os.getenv("JWT_SECRET", "dev_fallback_secret")
JWT_ALGORITHM = "HS256"
security = HTTPBearer()

_BCRYPT_MAX_BYTES = 72
_PREHASH_PREFIX = "sha256$"


def normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def validate_email_format(email: str) -> str:
    normalized = normalize_email(email)
    if not normalized or "@" not in normalized:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    local, _, domain = normalized.partition("@")
    if not local or "." not in domain or len(normalized) > 255:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    return normalized


def validate_password_policy(password: str) -> None:
    if not isinstance(password, str) or len(password) < 8 or len(password) > 128:
        raise HTTPException(
            status_code=400,
            detail="Password must be between 8 and 128 characters.",
        )
    has_letter = any(ch.isalpha() for ch in password)
    has_number = any(ch.isdigit() for ch in password)
    if not has_letter or not has_number:
        raise HTTPException(
            status_code=400,
            detail="Password must include at least one letter and one number.",
        )


def hash_password(password: str) -> str:
    """Hash password with bcrypt. Passwords >72 UTF-8 bytes are safely SHA-256 pre-hashed."""
    pw_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt()
    if len(pw_bytes) <= _BCRYPT_MAX_BYTES:
        return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")
    digest = hashlib.sha256(pw_bytes).hexdigest().encode("ascii")
    return _PREHASH_PREFIX + bcrypt.hashpw(digest, salt).decode("utf-8")


def verify_password(password: str, hashed_password: str) -> bool:
    """Verify password against stored bcrypt hash without raising on >72-byte inputs."""
    if not hashed_password:
        return False
    pw_bytes = (password or "").encode("utf-8")
    try:
        if hashed_password.startswith(_PREHASH_PREFIX):
            digest = hashlib.sha256(pw_bytes).hexdigest().encode("ascii")
            return bcrypt.checkpw(digest, hashed_password[len(_PREHASH_PREFIX):].encode("utf-8"))
        if len(pw_bytes) > _BCRYPT_MAX_BYTES:
            # Perform constant-time work against stored hash before returning False
            bcrypt.checkpw(b"\x00" * 16, hashed_password.encode("utf-8"))
            return False
        return bcrypt.checkpw(pw_bytes, hashed_password.encode("utf-8"))
    except ValueError:
        return False


# Precomputed dummy hash used to equalize login response time for non-existent emails
DUMMY_PASSWORD_HASH = hash_password("SceneplotTimingGuard!2026")


def hash_reset_code(user_id: int, code: str) -> str:
    return hmac.new(
        JWT_SECRET.encode("utf-8"),
        f"{user_id}:{code}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def verify_reset_code_hash(user_id: int, code: str, stored_hash: str) -> bool:
    if not stored_hash:
        return False
    expected = hash_reset_code(user_id, code)
    return hmac.compare_digest(expected, stored_hash)


def create_access_token(user_id: int, email: str, token_version: int = 1) -> str:
    payload = {
        "sub": str(user_id),
        "email": email,
        "scope": "access",
        "tv": int(token_version if token_version is not None else 1),
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_password_reset_token(user_id: int, code_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "scope": "password_reset",
        "jti": str(code_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_password_reset_token(token: str) -> tuple[int, int]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise ValueError("Reset token expired") from exc
    except jwt.InvalidTokenError as exc:
        raise ValueError("Invalid reset token") from exc

    if payload.get("scope") != "password_reset":
        raise ValueError("Invalid reset token scope")

    try:
        user_id = int(payload["sub"])
        code_id = int(payload["jti"])
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("Malformed reset token") from exc

    return user_id, code_id


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> int:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    if payload.get("scope") != "access":
        raise HTTPException(status_code=401, detail="Invalid token scope")

    try:
        user_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token")

    token_tv = payload.get("tv")
    if not isinstance(token_tv, int) or isinstance(token_tv, bool):
        raise HTTPException(status_code=401, detail="Invalid token version")

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT token_version FROM users WHERE id = %s;",
                (user_id,),
            )
            row = cur.fetchone()

    if not row:
        raise HTTPException(status_code=401, detail="Invalid token")

    db_tv = 1 if row[0] is None else int(row[0])
    if token_tv != db_tv:
        raise HTTPException(status_code=401, detail="Session expired — please sign in again")

    return user_id
