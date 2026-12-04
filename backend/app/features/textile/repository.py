from __future__ import annotations

import os
import sqlite3
import uuid
from typing import Any

from app.core.config import get_settings
from app.core.db import get_db
from app.features.textile.dataset import DEFAULT_USD_TO_UZS
from app.features.textile.schemas import (
    FactorySettings,
    FactorySettingsUpdateRequest,
    InputChannel,
    OrderCreateRequest,
    OrderUpdateRequest,
    ParsedBrigadirReport,
    SkillUpsertRequest,
    SourceMode,
    StoredReportItem,
    SubcontractorCreateRequest,
    SubcontractorPartner,
)


def _bump_data_version(conn: sqlite3.Connection) -> int:
    conn.execute(
        """
        INSERT INTO textile_meta (key, value) VALUES ('data_version', '1')
        ON CONFLICT(key) DO NOTHING
        """
    )
    conn.execute(
        """
        UPDATE textile_meta
        SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)
        WHERE key = 'data_version'
        """
    )
    row = conn.execute("SELECT value FROM textile_meta WHERE key = 'data_version'").fetchone()
    return int(row["value"]) if row is not None else 1


def ensure_textile_defaults() -> None:
    """Initialize factory settings row and metadata version counter without inserting fake data."""
    cfg = get_settings()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_factory_settings (
                id, factory_name, currency_rate_uzs, starting_cash_usd, weekly_payroll_ops_usd
            ) VALUES (1, ?, ?, 0.0, 0.0)
            ON CONFLICT(id) DO NOTHING
            """,
            (cfg.default_factory_name, DEFAULT_USD_TO_UZS),
        )
        conn.execute(
            """
            INSERT INTO textile_meta (key, value) VALUES ('data_version', '1')
            ON CONFLICT(key) DO NOTHING
            """
        )


def get_data_version() -> int:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM textile_meta WHERE key = 'data_version'").fetchone()
    return int(row["value"]) if row is not None else 1


def set_public_url(url: str) -> None:
    clean = url.strip()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_meta (key, value) VALUES ('public_url', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (clean,),
        )
        _bump_data_version(conn)


def get_public_url() -> str | None:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM textile_meta WHERE key = 'public_url'").fetchone()
    if row is None:
        return None
    val = str(row["value"]).strip()
    return val or None


def _row_to_settings(row: sqlite3.Row | None) -> FactorySettings:
    cfg = get_settings()
    if row is None:
        return FactorySettings(
            factory_name=cfg.default_factory_name,
            currency_rate_uzs=DEFAULT_USD_TO_UZS,
            starting_cash_usd=0.0,
            weekly_payroll_ops_usd=0.0,
        )
    return FactorySettings(
        factory_name=str(row["factory_name"]),
        currency_rate_uzs=int(row["currency_rate_uzs"]),
        starting_cash_usd=float(row["starting_cash_usd"]),
        weekly_payroll_ops_usd=float(row["weekly_payroll_ops_usd"]),
    )


def _row_to_subcontractor(row: sqlite3.Row) -> SubcontractorPartner:
    return SubcontractorPartner(
        partner_id=str(row["partner_id"]),
        name=str(row["name"]),
        district=str(row["district"]),
        specialty=str(row["specialty"]),
        free_daily_capacity_qty=int(row["free_daily_capacity_qty"]),
        quality_score_aql=str(row["quality_score_aql"]),
        cost_per_unit_usd=float(row["cost_per_unit_usd"]),
        verified_by_cluster=bool(row["verified_by_cluster"]),
    )


def _row_to_report(row: sqlite3.Row) -> StoredReportItem:
    return StoredReportItem(
        id=int(row["id"]),
        sender_name=str(row["sender_name"]),
        channel=row["channel"],
        raw_text=str(row["raw_text"]),
        has_image=bool(row["has_image"]),
        order_id=str(row["order_id"]),
        line_id=str(row["line_id"]),
        parsed=ParsedBrigadirReport.model_validate_json(str(row["parsed_json"])),
        source_mode=row["source_mode"],
        latency_ms=float(row["latency_ms"]),
        created_at=str(row["created_at"]),
    )


def fetch_dashboard_snapshot(
    report_limit: int = 20,
) -> tuple[
    FactorySettings,
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[SubcontractorPartner],
    list[StoredReportItem],
    int,
    str | None,
    str,
]:
    """Read complete factory operational snapshot over a single SQLite connection."""
    with get_db() as conn:
        settings_row = conn.execute("SELECT * FROM textile_factory_settings WHERE id = 1").fetchone()
        if settings_row is None:
            cfg = get_settings()
            conn.execute(
                """
                INSERT INTO textile_factory_settings (
                    id, factory_name, currency_rate_uzs, starting_cash_usd, weekly_payroll_ops_usd
                ) VALUES (1, ?, ?, 0.0, 0.0)
                ON CONFLICT(id) DO NOTHING
                """,
                (cfg.default_factory_name, DEFAULT_USD_TO_UZS),
            )
            settings_row = conn.execute(
                "SELECT * FROM textile_factory_settings WHERE id = 1"
            ).fetchone()

        order_rows = conn.execute("SELECT * FROM textile_orders ORDER BY order_id ASC").fetchall()
        skill_rows = conn.execute("SELECT * FROM textile_skills ORDER BY rowid ASC").fetchall()
        partner_rows = conn.execute(
            "SELECT * FROM textile_subcontractors ORDER BY rowid ASC"
        ).fetchall()
        report_rows = conn.execute(
            "SELECT * FROM textile_reports ORDER BY id DESC LIMIT ?",
            (report_limit,),
        ).fetchall()
        meta_rows = conn.execute(
            "SELECT key, value FROM textile_meta WHERE key IN ('data_version', 'public_url')"
        ).fetchall()
        wal = str(conn.execute("PRAGMA journal_mode;").fetchone()[0]).upper()

    meta = {str(r["key"]): str(r["value"]) for r in meta_rows}
    data_version = int(meta.get("data_version", "1"))
    raw_pub = meta.get("public_url", "").strip()
    public_url = raw_pub or None

    return (
        _row_to_settings(settings_row),
        [dict(r) for r in order_rows],
        [dict(r) for r in skill_rows],
        [_row_to_subcontractor(r) for r in partner_rows],
        [_row_to_report(r) for r in report_rows],
        data_version,
        public_url,
        wal,
    )


def fetch_all_orders() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_orders ORDER BY order_id ASC").fetchall()
    return [dict(r) for r in rows]


def fetch_order_by_id(order_id: str) -> dict[str, Any] | None:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE lower(order_id) = lower(?)",
            (order_id.strip(),),
        ).fetchone()
    return dict(row) if row is not None else None


def fetch_all_skills() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_skills ORDER BY rowid ASC").fetchall()
    return [dict(r) for r in rows]


def fetch_all_subcontractors() -> list[SubcontractorPartner]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_subcontractors ORDER BY rowid ASC").fetchall()
    return [_row_to_subcontractor(r) for r in rows]


def get_factory_settings() -> FactorySettings:
    ensure_textile_defaults()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM textile_factory_settings WHERE id = 1").fetchone()
    return _row_to_settings(row)


def update_factory_settings(req: FactorySettingsUpdateRequest) -> FactorySettings:
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_factory_settings (
                id, factory_name, currency_rate_uzs, starting_cash_usd, weekly_payroll_ops_usd, updated_at
            ) VALUES (1, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
                factory_name = excluded.factory_name,
                currency_rate_uzs = excluded.currency_rate_uzs,
                starting_cash_usd = excluded.starting_cash_usd,
                weekly_payroll_ops_usd = excluded.weekly_payroll_ops_usd,
                updated_at = datetime('now')
            """,
            (
                req.factory_name.strip(),
                req.currency_rate_uzs,
                req.starting_cash_usd,
                req.weekly_payroll_ops_usd,
            ),
        )
        _bump_data_version(conn)
        row = conn.execute("SELECT * FROM textile_factory_settings WHERE id = 1").fetchone()
    return _row_to_settings(row)


def create_order(req: OrderCreateRequest) -> dict[str, Any]:
    clean_id = req.order_id.strip().upper()
    with get_db() as conn:
        existing = conn.execute(
            "SELECT 1 FROM textile_orders WHERE lower(order_id) = lower(?)",
            (clean_id,),
        ).fetchone()
        if existing is not None:
            raise ValueError(f"Bu buyurtma kodi allaqachon mavjud: {clean_id}")
        conn.execute(
            """
            INSERT INTO textile_orders (
                order_id, client_name, product_name, business_model, line_id,
                total_qty, cut_qty, sewn_qty, qc_passed_qty, defect_qty, packed_qty,
                smv_minutes, assigned_workers, present_workers,
                absent_overlock, absent_raspashivka, deadline_days,
                order_value_usd, daily_penalty_pct, payment_due_days,
                piece_rate_uzs, blocker_reason
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                clean_id,
                req.client_name.strip(),
                req.product_name.strip(),
                req.business_model,
                req.line_id.strip(),
                req.total_qty,
                req.cut_qty,
                req.sewn_qty,
                req.qc_passed_qty,
                req.defect_qty,
                req.packed_qty,
                req.smv_minutes,
                req.assigned_workers,
                req.present_workers,
                req.absent_overlock,
                req.absent_raspashivka,
                req.deadline_days,
                req.order_value_usd,
                req.daily_penalty_pct,
                req.payment_due_days,
                req.piece_rate_uzs,
                req.blocker_reason.strip(),
            ),
        )
        _bump_data_version(conn)
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (clean_id,),
        ).fetchone()
    return dict(row)


def update_order(order_id: str, req: OrderUpdateRequest) -> dict[str, Any] | None:
    updates = req.model_dump(exclude_none=True)
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_orders WHERE lower(order_id) = lower(?)",
            (order_id.strip(),),
        ).fetchone()
        if row is None:
            return None
        actual_id = str(row["order_id"])
        if updates:
            set_clauses = ", ".join(f"{col} = ?" for col in updates)
            values = [
                val.strip() if isinstance(val, str) else val
                for val in updates.values()
            ]
            values.append(actual_id)
            conn.execute(
                f"UPDATE textile_orders SET {set_clauses} WHERE order_id = ?",
                values,
            )
            _bump_data_version(conn)
        updated = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (actual_id,),
        ).fetchone()
    return dict(updated) if updated is not None else None


def delete_order(order_id: str) -> bool:
    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM textile_orders WHERE lower(order_id) = lower(?)",
            (order_id.strip(),),
        )
        if cursor.rowcount > 0:
            _bump_data_version(conn)
            return True
    return False


def upsert_skill(req: SkillUpsertRequest) -> None:
    clean_code = req.skill_code.strip().lower()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_skills (
                skill_code, skill_label_uz, required_count, present_count, daily_wage_usd
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(skill_code) DO UPDATE SET
                skill_label_uz = excluded.skill_label_uz,
                required_count = excluded.required_count,
                present_count = excluded.present_count,
                daily_wage_usd = excluded.daily_wage_usd
            """,
            (
                clean_code,
                req.skill_label_uz.strip(),
                req.required_count,
                req.present_count,
                req.daily_wage_usd,
            ),
        )
        _bump_data_version(conn)


def delete_skill(skill_code: str) -> bool:
    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM textile_skills WHERE lower(skill_code) = lower(?)",
            (skill_code.strip(),),
        )
        if cursor.rowcount > 0:
            _bump_data_version(conn)
            return True
    return False


def create_subcontractor(req: SubcontractorCreateRequest) -> SubcontractorPartner:
    partner_id = (req.partner_id or f"SUB-{uuid.uuid4().hex[:6].upper()}").strip().upper()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_subcontractors (
                partner_id, name, district, specialty, free_daily_capacity_qty,
                quality_score_aql, cost_per_unit_usd, verified_by_cluster
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
            ON CONFLICT(partner_id) DO UPDATE SET
                name = excluded.name,
                district = excluded.district,
                specialty = excluded.specialty,
                free_daily_capacity_qty = excluded.free_daily_capacity_qty,
                quality_score_aql = excluded.quality_score_aql,
                cost_per_unit_usd = excluded.cost_per_unit_usd
            """,
            (
                partner_id,
                req.name.strip(),
                req.district.strip(),
                req.specialty.strip(),
                req.free_daily_capacity_qty,
                req.quality_score_aql.strip(),
                req.cost_per_unit_usd,
            ),
        )
        _bump_data_version(conn)
        row = conn.execute(
            "SELECT * FROM textile_subcontractors WHERE partner_id = ?",
            (partner_id,),
        ).fetchone()
    return _row_to_subcontractor(row)


def delete_subcontractor(partner_id: str) -> bool:
    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM textile_subcontractors WHERE lower(partner_id) = lower(?)",
            (partner_id.strip(),),
        )
        if cursor.rowcount > 0:
            _bump_data_version(conn)
            return True
    return False


def apply_parsed_report(
    sender_name: str,
    channel: InputChannel,
    raw_text: str,
    has_image: bool,
    parsed: ParsedBrigadirReport,
    source_mode: SourceMode,
    latency_ms: float,
) -> int:
    """Persist report and apply parsed deltas only when a real order matches order_id or line_id."""
    with get_db() as conn:
        row = None
        if parsed.order_id and parsed.order_id.upper() != "BIRIKTIRILMAGAN":
            row = conn.execute(
                "SELECT * FROM textile_orders WHERE lower(order_id) = lower(?)",
                (parsed.order_id.strip(),),
            ).fetchone()
        if row is None and parsed.line_id:
            row = conn.execute(
                "SELECT * FROM textile_orders WHERE lower(line_id) = lower(?) LIMIT 1",
                (parsed.line_id.strip(),),
            ).fetchone()

        stored_order_id = str(row["order_id"]) if row is not None else "BIRIKTIRILMAGAN"
        stored_line_id = str(row["line_id"]) if row is not None else (parsed.line_id.strip() or "Seh")

        if row is not None:
            parsed.order_id = stored_order_id
            total_qty = int(row["total_qty"])
            new_cut = min(total_qty, int(row["cut_qty"]) + parsed.cut_delta_qty)
            new_sewn = min(total_qty, int(row["sewn_qty"]) + parsed.sewn_delta_qty)
            if parsed.cut_delta_qty == 0 and new_sewn > new_cut:
                new_cut = min(total_qty, new_sewn + 120)
            new_qc = min(total_qty, int(row["qc_passed_qty"]) + parsed.qc_passed_delta_qty)
            new_defect = min(total_qty, int(row["defect_qty"]) + parsed.defect_delta_qty)
            new_packed = min(new_qc, int(row["packed_qty"]) + parsed.packed_delta_qty)

            assigned = int(row["assigned_workers"])
            new_abs_ov = (
                parsed.absent_overlock if parsed.absent_overlock > 0 else int(row["absent_overlock"])
            )
            new_abs_ra = (
                parsed.absent_raspashivka
                if parsed.absent_raspashivka > 0
                else int(row["absent_raspashivka"])
            )
            new_present = max(1, assigned - new_abs_ov - new_abs_ra)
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
                    stored_order_id,
                ),
            )

            totals = conn.execute(
                "SELECT SUM(absent_overlock) AS ov, SUM(absent_raspashivka) AS ra FROM textile_orders"
            ).fetchone()
            tot_ov = int(totals["ov"] or 0)
            tot_ra = int(totals["ra"] or 0)
            conn.execute(
                "UPDATE textile_skills SET present_count = MAX(0, required_count - ?) WHERE skill_code = 'overlock'",
                (tot_ov,),
            )
            conn.execute(
                "UPDATE textile_skills SET present_count = MAX(0, required_count - ?) WHERE skill_code = 'raspashivka'",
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
                stored_order_id,
                stored_line_id,
                parsed.model_dump_json(),
                source_mode,
                latency_ms,
            ),
        )
        _bump_data_version(conn)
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
            "SELECT * FROM textile_orders WHERE lower(order_id) = lower(?)",
            (order_id.strip(),),
        ).fetchone()
        if row is None:
            return False

        actual_id = str(row["order_id"])
        new_present = int(row["present_workers"]) + extra_overlock + extra_raspashivka
        new_abs_ov = max(0, int(row["absent_overlock"]) - extra_overlock)
        new_abs_ra = max(0, int(row["absent_raspashivka"]) - extra_raspashivka)
        total_qty = int(row["total_qty"])
        new_qc = min(total_qty, int(row["qc_passed_qty"]) + subcontract_qty)
        new_sewn = max(int(row["sewn_qty"]), new_qc)
        new_cut = max(int(row["cut_qty"]), new_sewn)
        new_packed = min(new_qc, int(row["packed_qty"]) + subcontract_qty)

        if resolve_blocker or overtime_hours >= 2.0:
            new_qc = max(new_qc, int(row["sewn_qty"]) - int(row["defect_qty"]))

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
                actual_id,
            ),
        )
        _bump_data_version(conn)
        return True


def fetch_recent_reports(limit: int = 20) -> list[StoredReportItem]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM textile_reports ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [_row_to_report(r) for r in rows]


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
