from __future__ import annotations

from typing import Any

from app.features.textile.schemas import (
    OrderStatus,
    OrderSummary,
    PulseKpi,
    PulseLineItem,
    PulseMoodComment,
    PulseMoodSummary,
    PulseResponse,
)


def _derive_skill_focus_uz(order: OrderSummary) -> str:
    if order.absent_overlock > 0 and order.absent_raspashivka > 0:
        return "Overlok va raspashivka"
    if order.absent_overlock > 0:
        return "Overlok ustasi"
    if order.absent_raspashivka > 0:
        return "Raspashivka ustasi"
    if order.qc_passed_qty - order.packed_qty >= 350:
        return "Dazmol va qadoqlash"
    return "Umumiy tikuv oqimi"


def _compute_mood_summary(
    moods: list[dict[str, Any]],
    *,
    fallback_pressure: int = 20,
    max_comments: int = 3,
) -> PulseMoodSummary:
    good = sum(1 for m in moods if m["mood"] == "good")
    hard = sum(1 for m in moods if m["mood"] == "hard")
    tired = sum(1 for m in moods if m["mood"] == "tired")
    total = good + hard + tired

    if total > 0:
        weighted = (good * 100.0 + hard * 58.0 + tired * 18.0) / total
        stability_pct = max(12, min(100, round(weighted)))
    else:
        stability_pct = max(30, min(96, 100 - fallback_pressure))

    comments = [
        PulseMoodComment(
            id=int(m["id"]),
            line_id=str(m["line_id"]),
            mood=m["mood"],
            comment_uz=str(m["comment_uz"]),
            created_at=str(m["created_at"]),
        )
        for m in moods
        if str(m.get("comment_uz", "")).strip()
    ][:max_comments]

    return PulseMoodSummary(
        good=good,
        hard=hard,
        tired=tired,
        total_votes=total,
        stability_pct=stability_pct,
        comments=comments,
    )


def compute_pulse_snapshot(
    orders: list[OrderSummary],
    pulse_states: dict[str, dict[str, Any]],
    mood_rows: list[dict[str, Any]],
) -> PulseResponse:
    """Compute per-line turnover risk, overtime fatigue, ROI vs loss, and anonymous moods."""
    orders_by_line: dict[str, OrderSummary] = {}
    for order in orders:
        prev = orders_by_line.get(order.line_id)
        if prev is None or order.money_at_risk_usd > prev.money_at_risk_usd:
            orders_by_line[order.line_id] = order

    moods_by_line: dict[str, list[dict[str, Any]]] = {}
    for row in mood_rows:
        moods_by_line.setdefault(str(row["line_id"]), []).append(row)

    line_items: list[PulseLineItem] = []
    for line_id, order in orders_by_line.items():
        state = pulse_states.get(line_id, {})
        overtime_week = round(float(state.get("overtime_hours_week", 2.0)), 1)
        relief_score = int(state.get("relief_score", 0))
        last_action_type = str(state.get("last_action_type", "") or "")
        last_action_note = str(state.get("last_action_note_uz", "") or "")

        missing_workers = max(0, order.assigned_workers - order.present_workers)
        line_moods = moods_by_line.get(line_id, [])
        good_cnt = sum(1 for m in line_moods if m["mood"] == "good")
        hard_cnt = sum(1 for m in line_moods if m["mood"] == "hard")
        tired_cnt = sum(1 for m in line_moods if m["mood"] == "tired")

        overtime_pts = round(min(36.0, overtime_week * 3.0))
        staff_pts = min(27, missing_workers * 9)
        delay_pts = min(
            14,
            round(order.projected_delay_days * 2.5) + (4 if order.blocker_reason else 0),
        )
        mood_delta = max(-14, min(20, tired_cnt * 6 + hard_cnt * 2 - good_cnt * 4))

        raw_risk = 8 + overtime_pts + staff_pts + delay_pts + mood_delta
        risk_score = max(5, min(98, raw_risk - relief_score))

        if risk_score >= 70:
            status: OrderStatus = "RED"
        elif risk_score >= 40:
            status = "YELLOW"
        else:
            status = "GREEN"

        piecework_drop_pct = min(
            36,
            missing_workers * 5
            + (6 if order.blocker_reason else 0)
            + (4 if order.balance_discrepancy_qty >= 20 else 0)
            + (2 if overtime_week >= 8.0 else 0),
        )
        retention_cost_usd = 40.0
        turnover_loss_usd = round(
            680.0 + missing_workers * 110.0 + min(240.0, overtime_week * 20.0),
            0,
        )

        mood_summary = _compute_mood_summary(
            line_moods,
            fallback_pressure=risk_score // 2,
            max_comments=3,
        )

        line_items.append(
            PulseLineItem(
                line_id=line_id,
                order_id=order.order_id,
                product_name=order.product_name,
                skill_focus_uz=_derive_skill_focus_uz(order),
                present_workers=order.present_workers,
                assigned_workers=order.assigned_workers,
                missing_workers=missing_workers,
                overtime_hours_week=overtime_week,
                piecework_drop_pct=piecework_drop_pct,
                risk_score=risk_score,
                status=status,
                retention_cost_usd=retention_cost_usd,
                turnover_loss_usd=turnover_loss_usd,
                last_action_type=last_action_type,
                last_action_note_uz=last_action_note,
                mood_summary=mood_summary,
            )
        )

    line_items.sort(
        key=lambda item: (
            0 if item.status == "RED" else (1 if item.status == "YELLOW" else 2),
            -item.risk_score,
            item.line_id,
        )
    )

    high_risk_lines = sum(1 for item in line_items if item.status == "RED")
    savable_loss = round(
        sum(
            item.turnover_loss_usd
            for item in line_items
            if item.status == "RED"
        ),
        0,
    )
    if savable_loss == 0.0:
        savable_loss = round(
            sum(
                item.turnover_loss_usd * 0.5
                for item in line_items
                if item.status == "YELLOW"
            ),
            0,
        )

    overall_mood = _compute_mood_summary(mood_rows, fallback_pressure=25, max_comments=6)
    recent_comments = overall_mood.comments

    return PulseResponse(
        kpi=PulseKpi(
            high_risk_lines=high_risk_lines,
            total_lines=len(line_items),
            savable_turnover_loss_usd=savable_loss,
            team_mood_pct=overall_mood.stability_pct,
        ),
        lines=line_items,
        mood_summary=overall_mood,
        recent_comments=recent_comments,
    )

