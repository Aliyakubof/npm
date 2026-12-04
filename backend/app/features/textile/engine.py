from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from app.features.textile.schemas import (
    ActionScenario,
    BalanceAlert,
    CashflowWeekBucket,
    DashboardKpi,
    FactorySettings,
    OrderStatus,
    OrderSummary,
    SimulationRequest,
    SkillLoadItem,
    StageName,
    SubcontractorPartner,
)

SHIFT_HOURS = 8.0
DEFAULT_LINE_EFFICIENCY = 0.78
OVERTIME_HOURLY_COST_PER_WORKER_USD = 3.2
TEMP_OVERLOCK_DAILY_COST_USD = 22.0
TEMP_RASPASHIVKA_DAILY_COST_USD = 24.0
SUBCONTRACT_DEFAULT_UNIT_COST_USD = 0.75
BLOCKER_EXPEDITE_COST_USD = 95.0

_UZ_MONTHS = (
    "yan",
    "fev",
    "mar",
    "apr",
    "may",
    "iyn",
    "iyl",
    "avg",
    "sen",
    "okt",
    "noy",
    "dek",
)


def compute_order_summary(raw: dict[str, Any]) -> OrderSummary:
    """Deterministically calculate SMV delay, balance discrepancy, and Money-at-Risk."""
    total_qty = int(raw["total_qty"])
    cut_qty = int(raw["cut_qty"])
    sewn_qty = int(raw["sewn_qty"])
    qc_passed_qty = int(raw["qc_passed_qty"])
    defect_qty = int(raw["defect_qty"])
    packed_qty = int(raw["packed_qty"])
    smv = max(0.5, float(raw["smv_minutes"]))
    assigned_workers = max(1, int(raw["assigned_workers"]))
    present_workers = max(1, int(raw["present_workers"]))
    absent_overlock = int(raw["absent_overlock"])
    absent_raspashivka = int(raw["absent_raspashivka"])
    deadline_days = max(1, int(raw["deadline_days"]))
    order_value_usd = float(raw["order_value_usd"])
    daily_penalty_pct = float(raw["daily_penalty_pct"])
    payment_due_days = int(raw["payment_due_days"])
    piece_rate_uzs = int(raw["piece_rate_uzs"])
    blocker_reason = str(raw.get("blocker_reason", "") or "")

    skill_penalty = max(0.55, 1.0 - (absent_overlock * 0.08 + absent_raspashivka * 0.07))
    daily_minutes = present_workers * SHIFT_HOURS * 60.0 * DEFAULT_LINE_EFFICIENCY * skill_penalty
    daily_capacity_qty = max(25, round(daily_minutes / smv))

    remaining_qty = max(0, total_qty - qc_passed_qty)
    material_words = ("zamok", "tugma", "birka", "mato", "raznoton", "krasilka")
    blocker_days = 1.25 if any(w in blocker_reason.lower() for w in material_words) else 0.0
    projected_days_to_finish = round((remaining_qty / daily_capacity_qty) + blocker_days, 1)
    projected_delay_days = round(max(0.0, projected_days_to_finish - deadline_days), 1)

    balance_discrepancy_qty = max(0, sewn_qty - (qc_passed_qty + defect_qty))
    packing_backlog = max(0, qc_passed_qty - packed_qty)

    bottleneck_stage: StageName = "Tikish"
    if any(w in blocker_reason.lower() for w in material_words):
        bottleneck_stage = "Xomashyo"
    elif sewn_qty > cut_qty:
        bottleneck_stage = "Bichish"
    elif balance_discrepancy_qty >= 25:
        bottleneck_stage = "OTK"
    elif packing_backlog >= 350:
        bottleneck_stage = "Qadoqlash"

    unit_value_usd = order_value_usd / max(1, total_qty)
    penalty_risk_usd = round(
        projected_delay_days * order_value_usd * (daily_penalty_pct / 100.0),
        2,
    )
    defect_loss_usd = round(
        (defect_qty * 0.35 + balance_discrepancy_qty * 0.65) * unit_value_usd,
        2,
    )
    money_at_risk_usd = round(penalty_risk_usd + defect_loss_usd, 2)

    if projected_delay_days >= 1.5 or balance_discrepancy_qty >= 50 or money_at_risk_usd >= 900.0:
        status: OrderStatus = "RED"
    elif projected_delay_days >= 0.4 or balance_discrepancy_qty >= 20 or packing_backlog >= 350:
        status = "YELLOW"
    else:
        status = "GREEN"

    return OrderSummary(
        order_id=str(raw["order_id"]),
        client_name=str(raw["client_name"]),
        product_name=str(raw["product_name"]),
        business_model=raw["business_model"],
        line_id=str(raw["line_id"]),
        total_qty=total_qty,
        cut_qty=cut_qty,
        sewn_qty=sewn_qty,
        qc_passed_qty=qc_passed_qty,
        defect_qty=defect_qty,
        packed_qty=packed_qty,
        remaining_qty=remaining_qty,
        smv_minutes=smv,
        assigned_workers=assigned_workers,
        present_workers=present_workers,
        absent_overlock=absent_overlock,
        absent_raspashivka=absent_raspashivka,
        daily_capacity_qty=daily_capacity_qty,
        deadline_days=deadline_days,
        projected_days_to_finish=projected_days_to_finish,
        projected_delay_days=projected_delay_days,
        status=status,
        bottleneck_stage=bottleneck_stage,
        blocker_reason=blocker_reason,
        balance_discrepancy_qty=balance_discrepancy_qty,
        order_value_usd=order_value_usd,
        daily_penalty_pct=daily_penalty_pct,
        penalty_risk_usd=penalty_risk_usd,
        defect_loss_usd=defect_loss_usd,
        money_at_risk_usd=money_at_risk_usd,
        payment_due_days=payment_due_days,
        piece_rate_uzs=piece_rate_uzs,
    )


def detect_balance_alerts(orders: list[OrderSummary]) -> list[BalanceAlert]:
    """Enforce Bichish >= Tikish >= OTK + Brak >= Qadoqlash to catch pripiska & bottlenecks."""
    alerts: list[BalanceAlert] = []
    for order in orders:
        unit_val = order.order_value_usd / max(1, order.total_qty)

        if order.balance_discrepancy_qty >= 20:
            impact = round(order.balance_discrepancy_qty * unit_val * 0.65, 2)
            alerts.append(
                BalanceAlert(
                    order_id=order.order_id,
                    order_name=order.product_name,
                    line_id=order.line_id,
                    anomaly_type="PRIPISKA_OR_HIDDEN_DEFECT",
                    severity="CRITICAL" if order.balance_discrepancy_qty >= 50 else "WARNING",
                    discrepancy_qty=order.balance_discrepancy_qty,
                    financial_impact_usd=impact,
                    message_uz=(
                        f"{order.line_id} ({order.order_id}) da hisob chiqmayapti: tikuvchilar {order.sewn_qty} ta "
                        f"tikdik degan, lekin OTK va brak bilan jami {order.qc_passed_qty + order.defect_qty} ta chiqdi — "
                        f"{order.balance_discrepancy_qty} ta kiyim hisobda ko'rinmayapti."
                    ),
                )
            )

        if order.sewn_qty > order.cut_qty:
            diff = order.sewn_qty - order.cut_qty
            alerts.append(
                BalanceAlert(
                    order_id=order.order_id,
                    order_name=order.product_name,
                    line_id=order.line_id,
                    anomaly_type="CUTTING_STARVATION",
                    severity="CRITICAL",
                    discrepancy_qty=diff,
                    financial_impact_usd=round(diff * unit_val * 0.5, 2),
                    message_uz=(
                        f"{order.line_id} ({order.order_id}): bichilgan matodan ({order.cut_qty} ta) "
                        f"ko'ra tikilgani ({order.sewn_qty} ta) {diff} taga ko'p chiqyapti — bichish hisobini tekshiring."
                    ),
                )
            )

        material_words = ("zamok", "tugma", "birka", "mato", "raznoton", "krasilka")
        if any(w in order.blocker_reason.lower() for w in material_words):
            alerts.append(
                BalanceAlert(
                    order_id=order.order_id,
                    order_name=order.product_name,
                    line_id=order.line_id,
                    anomaly_type="MATERIAL_BLOCKER",
                    severity="CRITICAL",
                    discrepancy_qty=min(order.remaining_qty, 180),
                    financial_impact_usd=order.penalty_risk_usd,
                    message_uz=(
                        f"{order.line_id} ({order.order_id}) to'xtab qolish xavfida: "
                        f"{order.blocker_reason}. Agar tezlashmasa {order.projected_delay_days} kun kechikadi."
                    ),
                )
            )

        packing_backlog = order.qc_passed_qty - order.packed_qty
        if packing_backlog >= 350:
            alerts.append(
                BalanceAlert(
                    order_id=order.order_id,
                    order_name=order.product_name,
                    line_id=order.line_id,
                    anomaly_type="PACKING_BOTTLENECK",
                    severity="WARNING",
                    discrepancy_qty=packing_backlog,
                    financial_impact_usd=round(order.penalty_risk_usd * 0.5, 2),
                    message_uz=(
                        f"{order.line_id} ({order.order_id}): tayyor bo'lgan {packing_backlog} ta kiyim "
                        "dazmol va qadoqlash stolida qolib ketgan — qadoqlovchi yetmayapti."
                    ),
                )
            )

    alerts.sort(key=lambda a: (0 if a.severity == "CRITICAL" else 1, -a.financial_impact_usd))
    return alerts


def compute_skill_load(raw_skills: list[dict[str, Any]]) -> list[SkillLoadItem]:
    """Compute factory-wide operator deficit and utilization percentage from real skill rows."""
    items: list[SkillLoadItem] = []
    for row in raw_skills:
        req = max(1, int(row["required_count"]))
        pres = max(0, int(row["present_count"]))
        deficit = max(0, req - pres)
        util = round((req / max(1, pres)) * 100.0, 1)
        if deficit >= 2 or util >= 112.0:
            status: OrderStatus = "RED"
        elif deficit >= 1 or util >= 104.0:
            status = "YELLOW"
        else:
            status = "GREEN"
        items.append(
            SkillLoadItem(
                skill_code=str(row["skill_code"]),
                skill_label_uz=str(row["skill_label_uz"]),
                required_count=req,
                present_count=pres,
                deficit_count=deficit,
                utilization_pct=util,
                status=status,
            )
        )
    return items


def _build_dynamic_week_labels(start_date: date | None = None) -> list[str]:
    base = start_date or date.today()
    labels: list[str] = []
    for idx in range(4):
        w_start = base + timedelta(days=idx * 7)
        w_end = w_start + timedelta(days=6)
        m1 = _UZ_MONTHS[w_start.month - 1]
        m2 = _UZ_MONTHS[w_end.month - 1]
        span = (
            f"{w_start.day}–{w_end.day} {m1}"
            if w_start.month == w_end.month
            else f"{w_start.day} {m1}–{w_end.day} {m2}"
        )
        labels.append(f"{idx + 1}-hafta ({span})")
    return labels


def compute_cashflow_30d(
    orders: list[OrderSummary],
    settings: FactorySettings,
    override_order: tuple[str, float, float] | None = None,
) -> list[CashflowWeekBucket]:
    """Compute 4-week real inflow vs factory weekly operational/payroll cashflow."""
    week_labels = _build_dynamic_week_labels()
    planned_inflow = [0.0, 0.0, 0.0, 0.0]
    projected_inflow = [0.0, 0.0, 0.0, 0.0]

    for order in orders:
        base_week = min(3, max(0, (order.payment_due_days - 1) // 7))
        planned_inflow[base_week] += order.order_value_usd

        delay_days = order.projected_delay_days
        penalty = order.penalty_risk_usd
        if override_order and order.order_id == override_order[0]:
            delay_days = override_order[1]
            penalty = override_order[2]

        shifted_day = order.payment_due_days + round(delay_days)
        shifted_week = min(3, max(0, (shifted_day - 1) // 7))
        net_inflow = max(0.0, order.order_value_usd - penalty)
        projected_inflow[shifted_week] += net_inflow

    outflow_weekly = float(settings.weekly_payroll_ops_usd)
    rate_uzs = settings.currency_rate_uzs
    payroll_uzs_mln = round((outflow_weekly * rate_uzs) / 1_000_000.0, 1)

    buckets: list[CashflowWeekBucket] = []
    running_cash_usd = float(settings.starting_cash_usd)
    for idx in range(4):
        running_cash_usd = running_cash_usd + projected_inflow[idx] - outflow_weekly
        cash_gap_usd = round(max(0.0, -running_cash_usd), 2)
        cash_gap_uzs_mln = round((cash_gap_usd * rate_uzs) / 1_000_000.0, 1)
        buckets.append(
            CashflowWeekBucket(
                week_label=week_labels[idx],
                planned_inflow_usd=round(planned_inflow[idx], 2),
                projected_inflow_usd=round(projected_inflow[idx], 2),
                outflow_payroll_and_ops_usd=round(outflow_weekly, 2),
                net_balance_usd=round(running_cash_usd, 2),
                cash_gap_usd=cash_gap_usd,
                cash_gap_uzs_mln=cash_gap_uzs_mln,
                payroll_event_uzs_mln=payroll_uzs_mln,
                is_cash_gap=cash_gap_usd > 0.0,
            )
        )
    return buckets


def simulate_intervention_math(
    order: OrderSummary,
    req: SimulationRequest,
    all_orders: list[OrderSummary],
    settings: FactorySettings,
    subcontractors: list[SubcontractorPartner] | None = None,
) -> dict[str, Any]:
    """Pure deterministic What-If calculation grounded in real order & factory numbers."""
    new_present = order.present_workers + req.extra_overlock + req.extra_raspashivka
    new_absent_overlock = max(0, order.absent_overlock - req.extra_overlock)
    new_absent_rasp = max(0, order.absent_raspashivka - req.extra_raspashivka)

    skill_penalty = max(0.55, 1.0 - (new_absent_overlock * 0.08 + new_absent_rasp * 0.07))
    effective_hours = SHIFT_HOURS + req.overtime_hours
    daily_minutes = new_present * effective_hours * 60.0 * DEFAULT_LINE_EFFICIENCY * skill_penalty
    new_daily_cap = max(25, round(daily_minutes / order.smv_minutes))

    offloaded_qty = min(order.remaining_qty, req.subcontract_qty)
    inhouse_remaining = max(0, order.remaining_qty - offloaded_qty)

    has_material_blocker = (
        "zamok" in order.blocker_reason.lower() or "mato" in order.blocker_reason.lower()
    )
    blocker_days = 0.0 if (req.resolve_blocker or not has_material_blocker) else 1.25
    new_days_to_finish = round((inhouse_remaining / new_daily_cap) + blocker_days, 1)
    after_delay_days = round(max(0.0, new_days_to_finish - order.deadline_days), 1)
    days_saved = round(max(0.0, order.projected_delay_days - after_delay_days), 1)

    unit_sub_cost = (
        subcontractors[0].cost_per_unit_usd
        if subcontractors and subcontractors[0].cost_per_unit_usd > 0
        else SUBCONTRACT_DEFAULT_UNIT_COST_USD
    )

    work_days_span = max(1.0, min(float(order.deadline_days), new_days_to_finish))
    overtime_cost = req.overtime_hours * new_present * OVERTIME_HOURLY_COST_PER_WORKER_USD * work_days_span
    worker_cost = (
        req.extra_overlock * TEMP_OVERLOCK_DAILY_COST_USD
        + req.extra_raspashivka * TEMP_RASPASHIVKA_DAILY_COST_USD
    ) * work_days_span
    subcontract_cost = offloaded_qty * unit_sub_cost
    blocker_cost = BLOCKER_EXPEDITE_COST_USD if (req.resolve_blocker and has_material_blocker) else 0.0
    intervention_cost_usd = round(overtime_cost + worker_cost + subcontract_cost + blocker_cost, 2)

    after_penalty_usd = round(
        after_delay_days * order.order_value_usd * (order.daily_penalty_pct / 100.0),
        2,
    )
    after_money_at_risk = round(after_penalty_usd + order.defect_loss_usd, 2)
    penalty_saved_usd = round(max(0.0, order.penalty_risk_usd - after_penalty_usd), 2)
    net_benefit_usd = round(penalty_saved_usd - intervention_cost_usd, 2)

    if after_delay_days >= 1.5:
        after_status: OrderStatus = "RED"
    elif after_delay_days >= 0.4:
        after_status = "YELLOW"
    else:
        after_status = "GREEN"

    before_cf = compute_cashflow_30d(all_orders, settings)
    after_cf = compute_cashflow_30d(
        all_orders,
        settings,
        override_order=(order.order_id, after_delay_days, after_penalty_usd),
    )
    before_gap = max((w.cash_gap_uzs_mln for w in before_cf), default=0.0)
    after_gap = max((w.cash_gap_uzs_mln for w in after_cf), default=0.0)
    cash_gap_reduced_uzs_mln = round(max(0.0, before_gap - after_gap), 1)

    return {
        "before_status": order.status,
        "after_status": after_status,
        "before_delay_days": order.projected_delay_days,
        "after_delay_days": after_delay_days,
        "days_saved": days_saved,
        "before_money_at_risk_usd": order.money_at_risk_usd,
        "after_money_at_risk_usd": after_money_at_risk,
        "intervention_cost_usd": intervention_cost_usd,
        "penalty_saved_usd": penalty_saved_usd,
        "net_benefit_usd": net_benefit_usd,
        "cash_gap_reduced_uzs_mln": cash_gap_reduced_uzs_mln,
        "projected_cashflow": after_cf,
    }


def build_costed_scenarios(
    order: OrderSummary,
    all_orders: list[OrderSummary],
    settings: FactorySettings,
    subcontractors: list[SubcontractorPartner] | None = None,
) -> list[ActionScenario]:
    """Generate 3 costed Uzbek operational scenarios grounded in actual orders & partners."""
    needs_blocker_fix = (
        "zamok" in order.blocker_reason.lower() or "mato" in order.blocker_reason.lower()
    )

    donor_order = next(
        (o for o in all_orders if o.status == "GREEN" and o.line_id != order.line_id),
        None,
    )
    donor_phrase = (
        f"Ishi me'yorida ketayotgan {donor_order.line_id} dan"
        if donor_order
        else "Bo'sh turgan liniyadan"
    )
    donor_title = (
        f"{donor_order.line_id} dan yordamga tikuvchi o'tkazish"
        if donor_order
        else "Bo'sh liniyadan yordamga tikuvchi o'tkazish"
    )

    partner = subcontractors[0] if subcontractors else None
    partner_phrase = (
        f"Hamkor {partner.name} ga"
        if partner
        else "Hamkor tikuv sehiga"
    )

    p_overtime = SimulationRequest(
        order_id=order.order_id,
        overtime_hours=3.5,
        extra_overlock=min(1, order.absent_overlock),
        resolve_blocker=needs_blocker_fix,
    )
    res_ot = simulate_intervention_math(order, p_overtime, all_orders, settings, subcontractors)

    p_realloc = SimulationRequest(
        order_id=order.order_id,
        extra_overlock=max(2, order.absent_overlock),
        extra_raspashivka=max(1, order.absent_raspashivka),
        overtime_hours=1.5,
        resolve_blocker=needs_blocker_fix,
    )
    res_re = simulate_intervention_math(order, p_realloc, all_orders, settings, subcontractors)

    sub_qty = min(order.remaining_qty, max(100, int(order.remaining_qty * 0.35)))
    p_sub = SimulationRequest(
        order_id=order.order_id,
        subcontract_qty=sub_qty,
        resolve_blocker=needs_blocker_fix,
    )
    res_sub = simulate_intervention_math(order, p_sub, all_orders, settings, subcontractors)

    return [
        ActionScenario(
            scenario_id="REALLOCATE",
            title_uz=donor_title,
            description_uz=(
                f"{donor_phrase} {p_realloc.extra_overlock} ta overlokchi va "
                f"{p_realloc.extra_raspashivka} ta raspashivkachini {order.line_id} ga yordamga qo'yish "
                f"(+1.5 soat ishlash). Buyurtma {res_re['days_saved']} kun tezroq bitadi."
            ),
            extra_cost_usd=res_re["intervention_cost_usd"],
            penalty_saved_usd=res_re["penalty_saved_usd"],
            net_benefit_usd=res_re["net_benefit_usd"],
            days_recovered=res_re["days_saved"],
            recommended_params=p_realloc,
        ),
        ActionScenario(
            scenario_id="OVERTIME",
            title_uz="Kechqurun +3.5 soat qo'shimcha ishlash (smena uzaytirish)",
            description_uz=(
                f"{order.line_id} jamoasi {order.deadline_days} kun kechqurun 3.5 soat ko'proq ishlaydi "
                f"va OTK har kuni sanab boradi. ${res_ot['intervention_cost_usd']:.0f} sarflab, "
                f"${res_ot['penalty_saved_usd']:.0f} jarimadan qutulasiz."
            ),
            extra_cost_usd=res_ot["intervention_cost_usd"],
            penalty_saved_usd=res_ot["penalty_saved_usd"],
            net_benefit_usd=res_ot["net_benefit_usd"],
            days_recovered=res_ot["days_saved"],
            recommended_params=p_overtime,
        ),
        ActionScenario(
            scenario_id="SUBCONTRACT",
            title_uz="Bir qismini hamkor sehga berish",
            description_uz=(
                f"{partner_phrase} {sub_qty} ta kiyimni tikishga berish. "
                f"Shu bilan {res_sub['days_saved']} kun vaqt yutasiz."
            ),
            extra_cost_usd=res_sub["intervention_cost_usd"],
            penalty_saved_usd=res_sub["penalty_saved_usd"],
            net_benefit_usd=res_sub["net_benefit_usd"],
            days_recovered=res_sub["days_saved"],
            recommended_params=p_sub,
        ),
    ]


def compute_dashboard_kpi(
    orders: list[OrderSummary],
    cashflow: list[CashflowWeekBucket],
) -> DashboardKpi:
    """Aggregate top-level executive KPIs cleanly including when orders list is empty."""
    red = sum(1 for o in orders if o.status == "RED")
    yellow = sum(1 for o in orders if o.status == "YELLOW")
    green = sum(1 for o in orders if o.status == "GREEN")
    total_risk = round(sum(o.money_at_risk_usd for o in orders), 2)
    total_pripiska = sum(o.balance_discrepancy_qty for o in orders)
    peak_bucket = max(cashflow, key=lambda w: w.cash_gap_uzs_mln, default=None)
    total_assigned = sum(o.assigned_workers for o in orders)
    total_present = sum(o.present_workers for o in orders)
    eff = round((total_present / total_assigned) * 100.0, 1) if total_assigned > 0 else 0.0

    return DashboardKpi(
        total_orders=len(orders),
        red_count=red,
        yellow_count=yellow,
        green_count=green,
        total_money_at_risk_usd=total_risk,
        total_pripiska_units=total_pripiska,
        peak_cash_gap_uzs_mln=peak_bucket.cash_gap_uzs_mln if peak_bucket else 0.0,
        peak_cash_gap_week=(
            peak_bucket.week_label
            if (peak_bucket and peak_bucket.cash_gap_uzs_mln > 0)
            else "Kassa barqaror"
        ),
        overall_efficiency_pct=eff,
    )
