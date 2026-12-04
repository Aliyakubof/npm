from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import sqlite3
from datetime import UTC, datetime, timedelta
from typing import Any

from app.core.config import get_settings
from app.core.db import get_db
from app.features.auth.schemas import ManagerUserInfo

PBKDF2_ITERATIONS = 200_000
_SYNCED_ENV_ADMINS: set[tuple[str, str, str, str]] = set()


def _now_utc() -> datetime:
    return datetime.now(UTC)


def _fmt_dt(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def _sha256_hex(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a 16-byte random salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    salt_b64 = base64.b64encode(salt).decode("ascii")
    dig_b64 = base64.b64encode(digest).decode("ascii")
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt_b64}${dig_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored PBKDF2-HMAC-SHA256 hash in constant time."""
    parts = stored_hash.split("$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return False
    try:
        iterations = int(parts[1])
        salt = base64.b64decode(parts[2].encode("ascii"))
        expected = base64.b64decode(parts[3].encode("ascii"))
    except (ValueError, TypeError):
        return False
    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(actual, expected)


def _row_to_user(row: sqlite3.Row | dict[str, Any]) -> ManagerUserInfo:
    chat_id = row["telegram_chat_id"]
    return ManagerUserInfo(
        id=int(row["id"]),
        username=str(row["username"]),
        display_name=str(row["display_name"]),
        telegram_chat_id=int(chat_id) if chat_id is not None else None,
        telegram_linked=chat_id is not None,
    )


def has_configured_users() -> bool:
    with get_db() as conn:
        cnt = int(conn.execute("SELECT COUNT(*) FROM manager_users").fetchone()[0])
    return cnt > 0


def ensure_env_admin_user() -> ManagerUserInfo | None:
    """Sync ADMIN_USERNAME / ADMIN_PASSWORD from env into manager_users while preserving Telegram binding."""
    settings = get_settings()
    username = settings.admin_username.strip().lower()
    password = settings.admin_password
    if not username or not password:
        return None

    sync_key = (str(settings.db_path), username, password, settings.admin_display_name)
    with get_db() as conn:
        existing = conn.execute(
            "SELECT * FROM manager_users WHERE lower(username) = lower(?)",
            (username,),
        ).fetchone()
        if existing is not None and sync_key in _SYNCED_ENV_ADMINS:
            return _row_to_user(existing)

        pw_hash = hash_password(password)
        if existing is None:
            cursor = conn.execute(
                """
                INSERT INTO manager_users (username, display_name, password_hash)
                VALUES (?, ?, ?)
                """,
                (username, settings.admin_display_name, pw_hash),
            )
            user_id = int(cursor.lastrowid or 0)
        else:
            user_id = int(existing["id"])
            conn.execute(
                """
                UPDATE manager_users
                SET username = ?, display_name = ?, password_hash = ?
                WHERE id = ?
                """,
                (username, settings.admin_display_name, pw_hash, user_id),
            )
        row = conn.execute("SELECT * FROM manager_users WHERE id = ?", (user_id,)).fetchone()
    _SYNCED_ENV_ADMINS.add(sync_key)
    return _row_to_user(row) if row is not None else None


def verify_password_credentials(username: str, password: str) -> ManagerUserInfo | None:
    clean_user = username.strip().lower()
    if not clean_user or not password:
        return None
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM manager_users WHERE lower(username) = lower(?)",
            (clean_user,),
        ).fetchone()
    if row is None:
        return None
    if not verify_password(password, str(row["password_hash"])):
        return None
    return _row_to_user(row)


def create_session(user_id: int, ttl_days: int = 7) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _sha256_hex(raw_token)
    now_str = _fmt_dt(_now_utc())
    expires_str = _fmt_dt(_now_utc() + timedelta(days=ttl_days))
    with get_db() as conn:
        conn.execute("DELETE FROM manager_sessions WHERE expires_at <= ?", (now_str,))
        conn.execute(
            """
            INSERT INTO manager_sessions (token_hash, user_id, expires_at)
            VALUES (?, ?, ?)
            """,
            (token_hash, user_id, expires_str),
        )
    return raw_token


def get_user_by_session(raw_token: str) -> ManagerUserInfo | None:
    if not raw_token or len(raw_token) < 16:
        return None
    token_hash = _sha256_hex(raw_token)
    now_str = _fmt_dt(_now_utc())
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT u.*
            FROM manager_sessions s
            JOIN manager_users u ON u.id = s.user_id
            WHERE s.token_hash = ? AND s.expires_at > ?
            """,
            (token_hash, now_str),
        ).fetchone()
    return _row_to_user(row) if row is not None else None


def revoke_session(raw_token: str) -> None:
    if not raw_token:
        return
    token_hash = _sha256_hex(raw_token)
    with get_db() as conn:
        conn.execute("DELETE FROM manager_sessions WHERE token_hash = ?", (token_hash,))


def create_telegram_link_token(user_id: int, ttl_seconds: int = 600) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    raw_token = "".join(secrets.choice(alphabet) for _ in range(8))
    token_hash = _sha256_hex(raw_token)
    expires_str = _fmt_dt(_now_utc() + timedelta(seconds=ttl_seconds))
    now_str = _fmt_dt(_now_utc())
    with get_db() as conn:
        conn.execute(
            "DELETE FROM telegram_link_tokens WHERE user_id = ? OR expires_at <= ?",
            (user_id, now_str),
        )
        conn.execute(
            """
            INSERT INTO telegram_link_tokens (token_hash, user_id, expires_at, used)
            VALUES (?, ?, ?, 0)
            """,
            (token_hash, user_id, expires_str),
        )
    return raw_token


def consume_telegram_link_token(
    raw_token: str,
    chat_id: int,
    display_name: str,
) -> ManagerUserInfo | None:
    clean = raw_token.strip().upper().removeprefix("LINK_")
    if not clean:
        return None
    token_hash = _sha256_hex(clean)
    now_str = _fmt_dt(_now_utc())
    with get_db() as conn:
        cursor = conn.execute(
            """
            UPDATE telegram_link_tokens
            SET used = 1
            WHERE token_hash = ? AND used = 0 AND expires_at > ?
            """,
            (token_hash, now_str),
        )
        if cursor.rowcount != 1:
            return None
        tok_row = conn.execute(
            "SELECT user_id FROM telegram_link_tokens WHERE token_hash = ?",
            (token_hash,),
        ).fetchone()
        if tok_row is None:
            return None
        user_id = int(tok_row["user_id"])

        # Transfer Telegram chat ownership atomically if another user previously held it
        conn.execute(
            "UPDATE manager_users SET telegram_chat_id = NULL WHERE telegram_chat_id = ? AND id != ?",
            (chat_id, user_id),
        )
        conn.execute(
            "UPDATE manager_users SET telegram_chat_id = ? WHERE id = ?",
            (chat_id, user_id),
        )
        conn.execute(
            """
            INSERT INTO textile_manager_chats (chat_id, display_name)
            VALUES (?, ?)
            ON CONFLICT(chat_id) DO UPDATE SET display_name = excluded.display_name
            """,
            (chat_id, display_name),
        )
        user_row = conn.execute("SELECT * FROM manager_users WHERE id = ?", (user_id,)).fetchone()
    return _row_to_user(user_row) if user_row is not None else None


def unlink_manager_telegram(user_id: int) -> bool:
    with get_db() as conn:
        row = conn.execute(
            "SELECT telegram_chat_id FROM manager_users WHERE id = ?",
            (user_id,),
        ).fetchone()
        if row is None:
            return False
        chat_id = row["telegram_chat_id"]
        conn.execute("UPDATE manager_users SET telegram_chat_id = NULL WHERE id = ?", (user_id,))
        if chat_id is not None:
            conn.execute("DELETE FROM textile_manager_chats WHERE chat_id = ?", (int(chat_id),))
        return chat_id is not None


def _env_manager_chat_ids() -> set[int]:
    raw = os.getenv("TELEGRAM_MANAGER_CHAT_IDS", "").strip()
    ids: set[int] = set()
    if not raw:
        return ids
    for part in raw.split(","):
        cleaned = part.strip()
        if not cleaned:
            continue
        try:
            ids.add(int(cleaned))
        except ValueError:
            continue
    return ids


def find_manager_by_chat_id(chat_id: int) -> ManagerUserInfo | None:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM manager_users WHERE telegram_chat_id = ?",
            (chat_id,),
        ).fetchone()
        if row is not None:
            return _row_to_user(row)

        if chat_id in _env_manager_chat_ids():
            admin_uname = get_settings().admin_username.strip().lower()
            if admin_uname:
                row = conn.execute(
                    "SELECT * FROM manager_users WHERE lower(username) = lower(?)",
                    (admin_uname,),
                ).fetchone()
            if row is None:
                row = conn.execute("SELECT * FROM manager_users ORDER BY id ASC LIMIT 1").fetchone()
            if row is not None:
                return _row_to_user(row)
    return None


def issue_telegram_login_code(user_id: int, chat_id: int, ttl_seconds: int = 300) -> str:
    raw_code = f"{secrets.randbelow(1_000_000):06d}"
    code_hash = _sha256_hex(raw_code)
    now_str = _fmt_dt(_now_utc())
    expires_str = _fmt_dt(_now_utc() + timedelta(seconds=ttl_seconds))
    with get_db() as conn:
        conn.execute(
            "DELETE FROM telegram_login_codes WHERE user_id = ? OR expires_at <= ?",
            (user_id, now_str),
        )
        conn.execute(
            """
            INSERT INTO telegram_login_codes (code_hash, user_id, chat_id, expires_at, used)
            VALUES (?, ?, ?, ?, 0)
            """,
            (code_hash, user_id, chat_id, expires_str),
        )
    return raw_code


def consume_telegram_login_code(raw_code: str) -> ManagerUserInfo | None:
    digits = "".join(ch for ch in raw_code.strip() if ch.isdigit())
    if len(digits) != 6:
        return None
    code_hash = _sha256_hex(digits)
    now_str = _fmt_dt(_now_utc())
    with get_db() as conn:
        cursor = conn.execute(
            """
            UPDATE telegram_login_codes
            SET used = 1
            WHERE code_hash = ? AND used = 0 AND expires_at > ?
            """,
            (code_hash, now_str),
        )
        if cursor.rowcount != 1:
            return None
        row = conn.execute(
            """
            SELECT u.*
            FROM telegram_login_codes c
            JOIN manager_users u ON u.id = c.user_id
            WHERE c.code_hash = ?
            """,
            (code_hash,),
        ).fetchone()
    return _row_to_user(row) if row is not None else None


def read_public_url_meta() -> str | None:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM textile_meta WHERE key = 'public_url'").fetchone()
    if row is None:
        return None
    val = str(row["value"]).strip()
    return val or None
