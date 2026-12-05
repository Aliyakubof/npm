from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager

from app.core.config import get_settings

SCHEMA_SQL = """
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    payload TEXT NOT NULL,
    verdict TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    latency_ms REAL NOT NULL,
    source_mode TEXT NOT NULL,
    summary TEXT NOT NULL,
    recommendations_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_evaluations_created_at ON evaluations(created_at DESC);

CREATE TABLE IF NOT EXISTS textile_orders (
    order_id TEXT PRIMARY KEY,
    client_name TEXT NOT NULL,
    product_name TEXT NOT NULL,
    business_model TEXT NOT NULL,
    line_id TEXT NOT NULL,
    total_qty INTEGER NOT NULL,
    cut_qty INTEGER NOT NULL,
    sewn_qty INTEGER NOT NULL,
    qc_passed_qty INTEGER NOT NULL,
    defect_qty INTEGER NOT NULL,
    packed_qty INTEGER NOT NULL,
    smv_minutes REAL NOT NULL,
    assigned_workers INTEGER NOT NULL,
    present_workers INTEGER NOT NULL,
    absent_overlock INTEGER NOT NULL DEFAULT 0,
    absent_raspashivka INTEGER NOT NULL DEFAULT 0,
    deadline_days INTEGER NOT NULL,
    order_value_usd REAL NOT NULL,
    daily_penalty_pct REAL NOT NULL,
    payment_due_days INTEGER NOT NULL,
    piece_rate_uzs INTEGER NOT NULL,
    blocker_reason TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS textile_skills (
    skill_code TEXT PRIMARY KEY,
    skill_label_uz TEXT NOT NULL,
    required_count INTEGER NOT NULL,
    present_count INTEGER NOT NULL,
    daily_wage_usd REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS textile_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_name TEXT NOT NULL,
    channel TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    has_image INTEGER NOT NULL DEFAULT 0,
    order_id TEXT NOT NULL,
    line_id TEXT NOT NULL,
    parsed_json TEXT NOT NULL,
    source_mode TEXT NOT NULL,
    latency_ms REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_textile_reports_created_at ON textile_reports(id DESC);

CREATE TABLE IF NOT EXISTS textile_pending_reports (
    draft_id TEXT PRIMARY KEY,
    chat_id INTEGER NOT NULL,
    message_id INTEGER,
    sender_name TEXT NOT NULL,
    channel TEXT NOT NULL,
    transcript_uz TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    has_image INTEGER NOT NULL DEFAULT 0,
    parsed_json TEXT NOT NULL,
    source_mode TEXT NOT NULL,
    latency_ms REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS textile_manager_chats (
    chat_id INTEGER PRIMARY KEY,
    display_name TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS manager_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    telegram_chat_id INTEGER UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS manager_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES manager_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_manager_sessions_expires_at ON manager_sessions(expires_at);

CREATE TABLE IF NOT EXISTS telegram_login_codes (
    code_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES manager_users(id) ON DELETE CASCADE,
    chat_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS telegram_link_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES manager_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS textile_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS textile_pulse_state (
    line_id TEXT PRIMARY KEY,
    overtime_hours_week REAL NOT NULL DEFAULT 0.0,
    relief_score INTEGER NOT NULL DEFAULT 0,
    last_action_type TEXT NOT NULL DEFAULT '',
    last_action_note_uz TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS textile_pulse_moods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    line_id TEXT NOT NULL,
    mood TEXT NOT NULL CHECK (mood IN ('good', 'hard', 'tired')),
    comment_uz TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_textile_pulse_moods_id ON textile_pulse_moods(id DESC);

CREATE TABLE IF NOT EXISTS textile_candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    skill TEXT NOT NULL,
    experience_years INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'INTERVIEW', 'HIRED', 'REJECTED')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_textile_candidates_created_at ON textile_candidates(id DESC);
"""


def init_db() -> None:
    settings = get_settings()
    with sqlite3.connect(settings.db_path) as conn:
        conn.executescript(SCHEMA_SQL)


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    settings = get_settings()
    conn = sqlite3.connect(settings.db_path, timeout=5.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
