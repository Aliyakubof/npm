from __future__ import annotations

import os
import uuid
from typing import Any, Literal

from app.core.db import get_db
from app.features.textile.dataset import (
    INITIAL_ORDERS,
    INITIAL_PULSE_LINES,
    INITIAL_PULSE_MOODS,
    INITIAL_SKILLS,
)
from app.features.textile.schemas import (
    InputChannel,
    ParsedBrigadirReport,
    PulseActionType,
    PulseMoodType,
    SourceMode,
    StoredReportItem,
)


def seed_textile_data(reset: bool = True) -> None:
    """Deterministically populate Namangan textile orders and skill matrix in < 30ms."""
    with get_db() as conn:
        if reset:
            conn.execute("DELETE FROM textile_orders")
            conn.execute("DELETE FROM textile_skills")
            conn.execute("DELETE FROM textile_reports")
            conn.execute("DELETE FROM textile_pending_reports")
            conn.execute("DELETE FROM textile_pulse_state")
            conn.execute("DELETE FROM textile_pulse_moods")

        existing = conn.execute("SELECT COUNT(*) FROM textile_orders").fetchone()[0]
        if existing == 0:
            conn.executemany(
                """
                INSERT INTO textile_orders (
                    order_id, client_name, product_name, business_model, line_id,
                    total_qty, cut_qty, sewn_qty, qc_passed_qty, defect_qty, packed_qty,
                    smv_minutes, assigned_workers, present_workers,
                    absent_overlock, absent_raspashivka, deadline_days,
                    order_value_usd, daily_penalty_pct, payment_due_days,
                    piece_rate_uzs, blocker_reason
                ) VALUES (
                    :order_id, :client_name, :product_name, :business_model, :line_id,
                    :total_qty, :cut_qty, :sewn_qty, :qc_passed_qty, :defect_qty, :packed_qty,
                    :smv_minutes, :assigned_workers, :present_workers,
                    :absent_overlock, :absent_raspashivka, :deadline_days,
                    :order_value_usd, :daily_penalty_pct, :payment_due_days,
                    :piece_rate_uzs, :blocker_reason
                )
                """,
                INITIAL_ORDERS,
            )

        existing_skills = conn.execute("SELECT COUNT(*) FROM textile_skills").fetchone()[0]
        if existing_skills == 0:
            conn.executemany(
                """
                INSERT INTO textile_skills (
                    skill_code, skill_label_uz, required_count, present_count, daily_wage_usd
                ) VALUES (
                    :skill_code, :skill_label_uz, :required_count, :present_count, :daily_wage_usd
                )
                """,
                INITIAL_SKILLS,
            )

        existing_pulse = conn.execute("SELECT COUNT(*) FROM textile_pulse_state").fetchone()[0]
        if existing_pulse == 0:
            conn.executemany(
                """
                INSERT INTO textile_pulse_state (
                    line_id, overtime_hours_week, relief_score, last_action_type, last_action_note_uz
                ) VALUES (
                    :line_id, :overtime_hours_week, :relief_score, :last_action_type, :last_action_note_uz
                )
                """,
                INITIAL_PULSE_LINES,
            )

        existing_moods = conn.execute("SELECT COUNT(*) FROM textile_pulse_moods").fetchone()[0]
        if existing_moods == 0:
            conn.executemany(
                """
                INSERT INTO textile_pulse_moods (line_id, mood, comment_uz)
                VALUES (:line_id, :mood, :comment_uz)
                """,
                INITIAL_PULSE_MOODS,
            )


def fetch_all_orders() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_orders ORDER BY order_id ASC").fetchall()
    return [dict(r) for r in rows]


def fetch_order_by_id(order_id: str) -> dict[str, Any] | None:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (order_id,),
        ).fetchone()
    return dict(row) if row is not None else None


def fetch_all_skills() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_skills ORDER BY rowid ASC").fetchall()
    return [dict(r) for r in rows]


def apply_parsed_report(
    sender_name: str,
    channel: InputChannel,
    raw_text: str,
    has_image: bool,
    parsed: ParsedBrigadirReport,
    source_mode: SourceMode,
    latency_ms: float,
) -> int:
    """Persist report and apply parsed production deltas to the matching order & skills."""
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (parsed.order_id,),
        ).fetchone()
        if row is None:
            # Match by line_id or fall back to flagship NMN-2401
            row = conn.execute(
                "SELECT * FROM textile_orders WHERE line_id = ? LIMIT 1",
                (parsed.line_id,),
            ).fetchone()
        if row is None:
            row = conn.execute("SELECT * FROM textile_orders ORDER BY order_id ASC LIMIT 1").fetchone()

        if row is not None:
            total_qty = int(row["total_qty"])
            new_cut = min(total_qty, int(row["cut_qty"]) + parsed.cut_delta_qty)
            new_sewn = min(total_qty, int(row["sewn_qty"]) + parsed.sewn_delta_qty)
            # Keep cutting ahead unless explicitly under-cut
            if parsed.cut_delta_qty == 0 and new_sewn > new_cut:
                new_cut = min(total_qty, new_sewn + 120)
            new_qc = min(total_qty, int(row["qc_passed_qty"]) + parsed.qc_passed_delta_qty)
            new_defect = min(total_qty, int(row["defect_qty"]) + parsed.defect_delta_qty)
            new_packed = min(new_qc, int(row["packed_qty"]) + parsed.packed_delta_qty)

            assigned = int(row["assigned_workers"])
            new_abs_ov = parsed.absent_overlock if parsed.absent_overlock > 0 else int(row["absent_overlock"])
            new_abs_ra = (
                parsed.absent_raspashivka if parsed.absent_raspashivka > 0 else int(row["absent_raspashivka"])
            )
            new_present = max(4, assigned - new_abs_ov - new_abs_ra)
            new_blocker = parsed.blocker_reason.strip() or str(row["blocker_reason"])

            conn.execute(
                """
                UPDATE textile_orders
                SET cut_qty = ?, sewn_qty = ?, qc_passed_qty = ?, defect_qty = ?, packed_qty = ?,
                    present_workers = ?, absent_overlock = ?, absent_raspashivka = ?, blocker_reason = ?
                WHERE order_id = ?
                """,
                (
                    new_cut,
                    new_sewn,
                    new_qc,
                    new_defect,
                    new_packed,
                    new_present,
                    new_abs_ov,
                    new_abs_ra,
                    new_blocker,
                    str(row["order_id"]),
                ),
            )

            # Sync factory-wide absent overlock/raspashivka snapshot
            totals = conn.execute(
                "SELECT SUM(absent_overlock) AS ov, SUM(absent_raspashivka) AS ra FROM textile_orders"
            ).fetchone()
            tot_ov = int(totals["ov"] or 0)
            tot_ra = int(totals["ra"] or 0)
            conn.execute(
                "UPDATE textile_skills SET present_count = MAX(1, required_count - ?) WHERE skill_code = 'overlock'",
                (tot_ov,),
            )
            conn.execute(
                "UPDATE textile_skills SET present_count = MAX(1, required_count - ?) WHERE skill_code = 'raspashivka'",
                (tot_ra,),
            )

        cursor = conn.execute(
            """
            INSERT INTO textile_reports (
                sender_name, channel, raw_text, has_image, order_id, line_id,
                parsed_json, source_mode, latency_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sender_name,
                channel,
                raw_text or "[Daftar rasmi yuklandi]",
                1 if has_image else 0,
                parsed.order_id,
                parsed.line_id,
                parsed.model_dump_json(),
                source_mode,
                latency_ms,
            ),
        )
        return int(cursor.lastrowid or 0)


def apply_order_intervention(
    order_id: str,
    extra_overlock: int,
    extra_raspashivka: int,
    subcontract_qty: int,
    resolve_blocker: bool,
    overtime_hours: float,
) -> bool:
    """Persist a director-approved What-If decision onto the live SQLite order record."""
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (order_id,),
        ).fetchone()
        if row is None:
            return False

        new_present = int(row["present_workers"]) + extra_overlock + extra_raspashivka
        new_abs_ov = max(0, int(row["absent_overlock"]) - extra_overlock)
        new_abs_ra = max(0, int(row["absent_raspashivka"]) - extra_raspashivka)
        total_qty = int(row["total_qty"])
        new_qc = min(total_qty, int(row["qc_passed_qty"]) + subcontract_qty)
        new_sewn = max(int(row["sewn_qty"]), new_qc)
        new_cut = max(int(row["cut_qty"]), new_sewn)
        new_packed = min(new_qc, int(row["packed_qty"]) + subcontract_qty)

        # If director approved overtime + OTK reconciliation, clear unlogged discrepancy too
        if resolve_blocker or overtime_hours >= 2.0:
            new_qc = max(new_qc, int(row["sewn_qty"]) - int(row["defect_qty"]))

        # Effective deadline cushion from extra overtime hours
        deadline_bonus = 1 if overtime_hours >= 2.0 else 0
        new_deadline = int(row["deadline_days"]) + deadline_bonus
        new_blocker = "" if resolve_blocker else str(row["blocker_reason"])

        conn.execute(
            """
            UPDATE textile_orders
            SET cut_qty = ?, sewn_qty = ?, qc_passed_qty = ?, packed_qty = ?,
                present_workers = ?, absent_overlock = ?, absent_raspashivka = ?,
                deadline_days = ?, blocker_reason = ?
            WHERE order_id = ?
            """,
            (
                new_cut,
                new_sewn,
                new_qc,
                new_packed,
                new_present,
                new_abs_ov,
                new_abs_ra,
                new_deadline,
                new_blocker,
                order_id,
            ),
        )
        if overtime_hours > 0.0:
            line_id = str(row["line_id"])
            conn.execute(
                """
                INSERT INTO textile_pulse_state (line_id, overtime_hours_week, relief_score)
                VALUES (?, ?, 0)
                ON CONFLICT(line_id) DO UPDATE SET
                    overtime_hours_week = ROUND(textile_pulse_state.overtime_hours_week + excluded.overtime_hours_week, 1),
                    relief_score = MAX(0, textile_pulse_state.relief_score - 5),
                    updated_at = datetime('now')
                """,
                (line_id, overtime_hours),
            )
        return True


def fetch_recent_reports(limit: int = 12) -> list[StoredReportItem]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM textile_reports ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    items: list[StoredReportItem] = []
    for r in rows:
        items.append(
            StoredReportItem(
                id=int(r["id"]),
                sender_name=str(r["sender_name"]),
                channel=r["channel"],
                raw_text=str(r["raw_text"]),
                has_image=bool(r["has_image"]),
                order_id=str(r["order_id"]),
                line_id=str(r["line_id"]),
                parsed=ParsedBrigadirReport.model_validate_json(str(r["parsed_json"])),
                source_mode=r["source_mode"],
                latency_ms=float(r["latency_ms"]),
                created_at=str(r["created_at"]),
            )
        )
    return items


def create_pending_report(
    chat_id: int,
    sender_name: str,
    channel: InputChannel,
    transcript_uz: str,
    raw_text: str,
    has_image: bool,
    parsed: ParsedBrigadirReport,
    source_mode: SourceMode,
    latency_ms: float,
) -> str:
    """Persist an unconfirmed voice/draft report waiting for user confirmation."""
    draft_id = uuid.uuid4().hex[:10]
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_pending_reports (
                draft_id, chat_id, message_id, sender_name, channel,
                transcript_uz, raw_text, has_image, parsed_json, source_mode, latency_ms, status
            ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
            """,
            (
                draft_id,
                chat_id,
                sender_name,
                channel,
                transcript_uz,
                raw_text,
                1 if has_image else 0,
                parsed.model_dump_json(),
                source_mode,
                latency_ms,
            ),
        )
    return draft_id


def update_pending_message_id(draft_id: str, message_id: int) -> None:
    with get_db() as conn:
        conn.execute(
            "UPDATE textile_pending_reports SET message_id = ? WHERE draft_id = ?",
            (message_id, draft_id),
        )


def claim_pending_report(
    draft_id: str,
    target_status: Literal["confirmed", "cancelled"],
) -> dict[str, Any] | None:
    """Atomically claim a pending draft once so repeated button taps are idempotent."""
    with get_db() as conn:
        cursor = conn.execute(
            "UPDATE textile_pending_reports SET status = ? WHERE draft_id = ? AND status = 'pending'",
            (target_status, draft_id),
        )
        if cursor.rowcount != 1:
            return None
        row = conn.execute(
            "SELECT * FROM textile_pending_reports WHERE draft_id = ?",
            (draft_id,),
        ).fetchone()
    return dict(row) if row is not None else None


def upsert_manager_chat(chat_id: int, display_name: str) -> None:
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_manager_chats (chat_id, display_name)
            VALUES (?, ?)
            ON CONFLICT(chat_id) DO UPDATE SET display_name = excluded.display_name
            """,
            (chat_id, display_name),
        )


def remove_manager_chat(chat_id: int) -> bool:
    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM textile_manager_chats WHERE chat_id = ?",
            (chat_id,),
        )
        return cursor.rowcount > 0


def list_manager_chats() -> list[int]:
    """Return deduplicated Telegram chat IDs subscribed to live manager updates."""
    chat_ids: set[int] = set()
    with get_db() as conn:
        rows = conn.execute("SELECT chat_id FROM textile_manager_chats").fetchall()
        for r in rows:
            chat_ids.add(int(r["chat_id"]))

    env_raw = os.getenv("TELEGRAM_MANAGER_CHAT_IDS", "").strip()
    if env_raw:
        for part in env_raw.split(","):
            cleaned = part.strip()
            if not cleaned:
                continue
            try:
                chat_ids.add(int(cleaned))
            except ValueError:
                continue

    return sorted(chat_ids)


def fetch_pulse_states() -> dict[str, dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_pulse_state").fetchall()
    return {str(r["line_id"]): dict(r) for r in rows}


def fetch_pulse_moods(limit: int = 80) -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM textile_pulse_moods ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def apply_pulse_action_db(line_id: str, action_type: PulseActionType) -> tuple[bool, str]:
    relief_map: dict[PulseActionType, tuple[int, float, str]] = {
        "bonus": (24, 0.0, "Tezkor rag'bat (+$40) patok jamoasiga tayinlandi"),
        "day_off": (28, 3.5, "1 kun navbatli dam va smena almashtirish tasdiqlandi"),
        "fix_condition": (22, 1.0, "Usta bilan shaxsiy suhbat va mashina sozlash belgilandi"),
    }
    relief_delta, overtime_cut, note_uz = relief_map[action_type]
    with get_db() as conn:
        order_row = conn.execute(
            "SELECT 1 FROM textile_orders WHERE line_id = ? LIMIT 1",
            (line_id,),
        ).fetchone()
        pulse_row = conn.execute(
            "SELECT 1 FROM textile_pulse_state WHERE line_id = ? LIMIT 1",
            (line_id,),
        ).fetchone()
        if order_row is None and pulse_row is None:
            return False, ""

        conn.execute(
            """
            INSERT INTO textile_pulse_state (
                line_id, overtime_hours_week, relief_score, last_action_type, last_action_note_uz, updated_at
            ) VALUES (?, 0.0, ?, ?, ?, datetime('now'))
            ON CONFLICT(line_id) DO UPDATE SET
                overtime_hours_week = ROUND(MAX(0.0, textile_pulse_state.overtime_hours_week - ?), 1),
                relief_score = MIN(65, textile_pulse_state.relief_score + ?),
                last_action_type = excluded.last_action_type,
                last_action_note_uz = excluded.last_action_note_uz,
                updated_at = datetime('now')
            """,
            (line_id, relief_delta, action_type, note_uz, overtime_cut, relief_delta),
        )
    return True, note_uz


def insert_pulse_mood(line_id: str, mood: PulseMoodType, comment_uz: str) -> int:
    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO textile_pulse_moods (line_id, mood, comment_uz)
            VALUES (?, ?, ?)
            """,
            (line_id, mood, comment_uz),
        )
        return int(cursor.lastrowid or 0)

