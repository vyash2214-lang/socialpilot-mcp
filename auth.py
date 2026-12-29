import hashlib
import os
import re
import secrets
import sqlite3

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Generator

from dotenv import load_dotenv
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from pwdlib import PasswordHash

# Environment variables supplied by Render or the OS take priority over .env
load_dotenv(encoding="utf-8-sig", override=False)

# ============================================================
# CONFIGURATION
# ============================================================

PROJECT_DIR = Path(__file__).resolve().parent

DATABASE_URL = os.getenv("DATABASE_URL")
USE_POSTGRES = bool(DATABASE_URL)

if USE_POSTGRES:
    import psycopg
    from psycopg.rows import dict_row

DATABASE_PATH = Path(
    os.getenv(
        "SOCIALPILOT_AUTH_DB",
        str(PROJECT_DIR / "socialpilot_auth.db"),
    )
)

SESSION_COOKIE = "socialpilot_session"
SESSION_DURATION_DAYS = 30

COOKIE_SECURE = (
    os.getenv("AUTH_COOKIE_SECURE", "false").lower() == "true"
)

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

password_hash = PasswordHash.recommended()

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


# ============================================================
# DATABASE
# ============================================================

def _q(query: str) -> str:
    """Use %s placeholders for PostgreSQL and ? for SQLite."""
    return query.replace("?", "%s") if USE_POSTGRES else query


@contextmanager
def get_db() -> Generator[Any, None, None]:
    if USE_POSTGRES:
        # prepare_threshold=None is required for Supabase Transaction Pooler (port 6543)
        connection = psycopg.connect(
            DATABASE_URL,
            row_factory=dict_row,
            prepare_threshold=None,
        )
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
    else:
        DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(
            str(DATABASE_PATH),
            timeout=15,
        )
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()


def initialize_database():
    with get_db() as db:
        if USE_POSTGRES:
            db.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id BIGSERIAL PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
            """)
            db.execute("""
                CREATE TABLE IF NOT EXISTS sessions (
                    id BIGSERIAL PRIMARY KEY,
                    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    token_hash TEXT NOT NULL UNIQUE,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
            """)
        else:
            db.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
            """)
            db.execute("""
                CREATE TABLE IF NOT EXISTS sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    token_hash TEXT NOT NULL UNIQUE,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
                )
            """)

        db.execute("""
            CREATE INDEX IF NOT EXISTS idx_sessions_user
            ON sessions(user_id)
        """)
        db.execute("""
            CREATE INDEX IF NOT EXISTS idx_sessions_expiry
            ON sessions(expires_at)
        """)


# Initialize authentication database.
initialize_database()


# ============================================================
# REQUEST MODELS & VALIDATION
# ============================================================

class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


def normalize_email(email: str) -> str:
    email = email.strip().lower()
    if not EMAIL_PATTERN.fullmatch(email):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address.",
        )
    return email


def validate_name(name: str) -> str:
    name = " ".join(name.strip().split())
    if len(name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please enter your full name.",
        )
    return name


# ============================================================
# SESSION HELPERS
# ============================================================

def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(48)
    token_digest = hash_session_token(token)
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=SESSION_DURATION_DAYS)

    with get_db() as db:
        db.execute(
            _q("DELETE FROM sessions WHERE expires_at <= ?"),
            (now.isoformat(),),
        )
        db.execute(
            _q("""
                INSERT INTO sessions (
                    user_id,
                    token_hash,
                    expires_at,
                    created_at
                )
                VALUES (?, ?, ?, ?)
            """),
            (
                user_id,
                token_digest,
                expires_at.isoformat(),
                now.isoformat(),
            ),
        )

    return token


def set_session_cookie(response: Response, token: str):
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=SESSION_DURATION_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response):
    response.delete_cookie(
        key=SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
    )


def get_current_user(
    socialpilot_session: str | None = Cookie(default=None),
):
    if not socialpilot_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="You are not logged in.",
        )

    token_digest = hash_session_token(socialpilot_session)
    now = datetime.now(timezone.utc).isoformat()

    with get_db() as db:
        row = db.execute(
            _q("""
                SELECT
                    users.id,
                    users.name,
                    users.email,
                    users.created_at
                FROM sessions
                JOIN users ON users.id = sessions.user_id
                WHERE sessions.token_hash = ?
                  AND sessions.expires_at > ?
            """),
            (token_digest, now),
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired. Please log in again.",
        )

    return dict(row)


# ============================================================
# REGISTRATION — PERMANENTLY DISABLED
# ============================================================

@router.post("/register")
def register():
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Registration is currently closed. Please log in with your existing account.",
    )


# ============================================================
# LOGIN
# ============================================================

@router.post("/login")
def login(
    payload: LoginRequest,
    response: Response,
):
    email = normalize_email(payload.email)

    with get_db() as db:
        user = db.execute(
            _q("""
                SELECT
                    id,
                    name,
                    email,
                    password_hash,
                    created_at
                FROM users
                WHERE email = ?
            """),
            (email,),
        ).fetchone()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not password_hash.verify(
        payload.password,
        user["password_hash"],
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_session(user["id"])
    set_session_cookie(response, token)

    return {
        "success": True,
        "message": "Login successful.",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "created_at": user["created_at"],
        },
    }


# ============================================================
# CURRENT USER / SESSION CHECK
# ============================================================

@router.get("/me")
def get_me(
    current_user: dict = Depends(get_current_user),
):
    return {
        "success": True,
        "user": current_user,
    }


# ============================================================
# LOGOUT
# ============================================================

@router.post("/logout")
def logout(
    response: Response,
    socialpilot_session: str | None = Cookie(default=None),
):
    if socialpilot_session:
        token_digest = hash_session_token(socialpilot_session)
        with get_db() as db:
            db.execute(
                _q("DELETE FROM sessions WHERE token_hash = ?"),
                (token_digest,),
            )

    clear_session_cookie(response)

    return {
        "success": True,
        "message": "You have been logged out.",
    }




# ============================================================
# TEMPORARY ADMIN PASSWORD RESET
# REMOVE THIS ENDPOINT AFTER RESETTING YOUR PASSWORD
# ============================================================

import hmac


class TemporaryPasswordResetRequest(BaseModel):
    email: str
    new_password: str = Field(min_length=12, max_length=128)
    reset_key: str


@router.post("/temporary-password-reset")
def temporary_password_reset(
    payload: TemporaryPasswordResetRequest,
):
    configured_key = os.getenv("SOCIALPILOT_PASSWORD_RESET_KEY")

    if not configured_key:
        raise HTTPException(
            status_code=status.HTTP_404_FORBIDDEN,
            detail="Password reset is not enabled.",
        )

    if not hmac.compare_digest(
        payload.reset_key,
        configured_key,
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid reset authorization.",
        )

    email = normalize_email(payload.email)

    new_hash = password_hash.hash(payload.new_password)

    with get_db() as db:
        user = db.execute(
            _q("SELECT id FROM users WHERE email = ?"),
            (email,),
        ).fetchone()

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No account found with that email.",
            )

        db.execute(
            _q("""
                UPDATE users
                SET password_hash = ?
                WHERE id = ?
            """),
            (new_hash, user["id"]),
        )

        db.execute(
            _q("DELETE FROM sessions WHERE user_id = ?"),
            (user["id"],),
        )

    return {
        "success": True,
        "message": "Password reset successfully. You can now log in.",
    }