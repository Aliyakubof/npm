from __future__ import annotations

from pathlib import Path

from app.core.config import get_settings
from app.core.db import get_db
from app.features.textile.ai_copilot import (
    generate_simulation_advice_uz,
    parse_brigadir_report,
)
from app.features.textile.artifacts import (
    generate_textile_pdf_report,
    generate_textile_pitch_deck,
)
from app.features.textile.dataset import (
    DEMO_PRESETS,
    FACTORY_NAME,
    SIMULATED_MOOD_COMMENTS,
    SUBCONTRACTOR_PARTNERS,
    USD_TO_UZS,
)
from app.features.textile.engine import (
    build_costed_scenarios,
    compute_cashflow_30d,
    compute_dashboard_kpi,
    compute_order_summary,
    compute_skill_load,
    detect_balance_alerts,
    simulate_intervention_math,
)
from app.features.textile.pulse import compute_pulse_snapshot
from app.features.textile.repository import (
    apply_order_intervention,
    apply_parsed_report,
    apply_pulse_action_db,
    fetch_all_orders,
    fetch_all_skills,
    fetch_order_by_id,
    fetch_pulse_moods,
    fetch_pulse_states,
    fetch_recent_reports,
    insert_pulse_mood,
    seed_textile_data,
)
from app.features.textile.schemas import (
    ApplyDecisionResponse,
    DashboardResponse,
    DemoPreset,
    IngestRequest,
    IngestResponse,
    InputChannel,
    ParsedBrigadirReport,
    PulseActionRequest,
    PulseActionResponse,
    PulseMoodSimRequest,
    PulseResponse,
    RuntimeTelemetry,
    SimulationRequest,
    SimulationResponse,
    SourceMode,
    TextileArtifactResponse,
)


def _get_runtime_telemetry() -> RuntimeTelemetry:
    settings = get_settings()
    with get_db() as conn:
        wal = str(conn.execute("PRAGMA journal_mode;").fetchone()[0]).upper()
    return RuntimeTelemetry(
        gemini_model=settings.gemini_model,
        vertex_express_active=settings.gemini_use_vertexai,
        live_api_configured=bool(settings.gemini_api_key),
        demo_fallback_enabled=settings.demo_fallback,
        db_mode=wal,
    )


def get_dashboard() -> DashboardResponse:
    """Build complete real-time director dashboard in < 25ms locally."""
    raw_orders = fetch_all_orders()
    if not raw_orders:
        seed_textile_data(reset=False)
        raw_orders = fetch_all_orders()

    orders = [compute_order_summary(r) for r in raw_orders]
    orders.sort(
        key=lambda o: (
            0 if o.status == "RED" else (1 if o.status == "YELLOW" else 2),
            -o.money_at_risk_usd,
        )
    )
    alerts = detect_balance_alerts(orders)
    skills = compute_skill_load(fetch_all_skills())
    cashflow = compute_cashflow_30d(orders)
    kpi = compute_dashboard_kpi(orders, cashflow)
    reports = fetch_recent_reports(limit=12)

    top_risk_order = orders[0]
    top_scenarios = build_costed_scenarios(top_risk_order, orders)

    return DashboardResponse(
        factory_name=FACTORY_NAME,
        currency_rate_uzs=USD_TO_UZS,
        kpi=kpi,
        orders=orders,
        balance_alerts=alerts,
        skills=skills,
        cashflow_30d=cashflow,
        recent_reports=reports,
        subcontractors=SUBCONTRACTOR_PARTNERS,
        ai_top_scenarios=top_scenarios,
        presets=DEMO_PRESETS,
        runtime=_get_runtime_telemetry(),
    )


def list_presets() -> list[DemoPreset]:
    return DEMO_PRESETS


def preview_brigadir_report(
    req: IngestRequest,
) -> tuple[ParsedBrigadirReport, SourceMode, float]:
    """Transcribe/parse a brigadir report via Gemini/fallback without persisting to SQLite."""
    raw_orders = fetch_all_orders()
    if not raw_orders:
        seed_textile_data(reset=False)
        raw_orders = fetch_all_orders()

    orders_by_id = {str(r["order_id"]): r for r in raw_orders}
    return parse_brigadir_report(req, orders_by_id)


def commit_brigadir_report(
    sender_name: str,
    channel: InputChannel,
    raw_text: str,
    has_image: bool,
    parsed: ParsedBrigadirReport,
    source_mode: SourceMode,
    latency_ms: float,
) -> IngestResponse:
    """Persist a verified/confirmed report into SQLite and compute updated alerts & dashboard."""
    report_id = apply_parsed_report(
        sender_name=sender_name,
        channel=channel,
        raw_text=raw_text,
        has_image=has_image,
        parsed=parsed,
        source_mode=source_mode,
        latency_ms=latency_ms,
    )

    dash = get_dashboard()
    order_alerts = [a for a in dash.balance_alerts if a.order_id == parsed.order_id]
    target_order = next(
        (o for o in dash.orders if o.order_id == parsed.order_id),
        dash.orders[0],
    )
    scenarios = build_costed_scenarios(target_order, dash.orders)

    return IngestResponse(
        report_id=report_id,
        parsed=parsed,
        source_mode=source_mode,
        latency_ms=latency_ms,
        new_alerts=order_alerts,
        recommended_scenarios=scenarios,
        dashboard=dash,
    )


def ingest_report(req: IngestRequest) -> IngestResponse:
    """Parse brigadir report via Gemini/fallback, persist deltas, and return live alerts + dashboard."""
    parsed, source_mode, latency_ms = preview_brigadir_report(req)
    return commit_brigadir_report(
        sender_name=req.sender_name,
        channel=req.channel,
        raw_text=parsed.transcript_uz or req.message_text,
        has_image=bool(req.image_base64),
        parsed=parsed,
        source_mode=source_mode,
        latency_ms=latency_ms,
    )


def simulate_what_if(req: SimulationRequest) -> SimulationResponse:
    """Run deterministic What-If intervention math + grounded Uzbek AI decision summary."""
    raw_orders = fetch_all_orders()
    if not raw_orders:
        seed_textile_data(reset=False)
        raw_orders = fetch_all_orders()

    target_raw = fetch_order_by_id(req.order_id)
    if target_raw is None:
        raise KeyError(f"Buyurtma topilmadi: {req.order_id}")

    all_orders = [compute_order_summary(r) for r in raw_orders]
    target_order = compute_order_summary(target_raw)
    sim_math = simulate_intervention_math(target_order, req, all_orders)
    scenarios = build_costed_scenarios(target_order, all_orders)
    advice_uz, source_mode, latency_ms = generate_simulation_advice_uz(
        target_order,
        req,
        sim_math,
        scenarios,
    )

    return SimulationResponse(
        order_id=target_order.order_id,
        order_name=target_order.product_name,
        before_status=sim_math["before_status"],
        after_status=sim_math["after_status"],
        before_delay_days=sim_math["before_delay_days"],
        after_delay_days=sim_math["after_delay_days"],
        days_saved=sim_math["days_saved"],
        before_money_at_risk_usd=sim_math["before_money_at_risk_usd"],
        after_money_at_risk_usd=sim_math["after_money_at_risk_usd"],
        intervention_cost_usd=sim_math["intervention_cost_usd"],
        penalty_saved_usd=sim_math["penalty_saved_usd"],
        net_benefit_usd=sim_math["net_benefit_usd"],
        cash_gap_reduced_uzs_mln=sim_math["cash_gap_reduced_uzs_mln"],
        ai_decision_summary_uz=advice_uz,
        source_mode=source_mode,
        latency_ms=latency_ms,
        scenarios=scenarios,
        projected_cashflow=sim_math["projected_cashflow"],
    )


def apply_what_if_decision(req: SimulationRequest) -> ApplyDecisionResponse:
    """Commit director's approved What-If intervention to SQLite and return refreshed dashboard."""
    sim = simulate_what_if(req)
    applied = apply_order_intervention(
        order_id=req.order_id,
        extra_overlock=req.extra_overlock,
        extra_raspashivka=req.extra_raspashivka,
        subcontract_qty=req.subcontract_qty,
        resolve_blocker=req.resolve_blocker,
        overtime_hours=req.overtime_hours,
    )
    return ApplyDecisionResponse(
        applied=applied,
        simulation=sim,
        dashboard=get_dashboard(),
    )


def reset_textile_demo() -> DashboardResponse:
    """1-click reset to clean Namangan demo state in < 30ms."""
    seed_textile_data(reset=True)
    return get_dashboard()


def export_pitch_deck() -> TextileArtifactResponse:
    return generate_textile_pitch_deck(get_dashboard())


def export_pdf_report() -> TextileArtifactResponse:
    return generate_textile_pdf_report(get_dashboard())


def resolve_textile_artifact(artifact_name: str) -> tuple[Path, str, str] | None:
    settings = get_settings()
    catalog: dict[str, tuple[str, str]] = {
        "pitch-deck": (
            "tekstil_ai_pitch_deck.pptx",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ),
        "report-pdf": ("tekstil_ai_report.pdf", "application/pdf"),
    }
    entry = catalog.get(artifact_name)
    if entry is None:
        return None
    filename, media_type = entry
    path = settings.artifacts_dir / filename
    if not path.exists():
        if artifact_name == "pitch-deck":
            export_pitch_deck()
        else:
            export_pdf_report()
    return path, media_type, filename


def get_pulse() -> PulseResponse:
    """Compute per-line turnover radar synced with orders, overtime, and shift moods."""
    raw_orders = fetch_all_orders()
    if not raw_orders:
        seed_textile_data(reset=False)
        raw_orders = fetch_all_orders()
    orders = [compute_order_summary(r) for r in raw_orders]
    pulse_states = fetch_pulse_states()
    if not pulse_states:
        seed_textile_data(reset=False)
        pulse_states = fetch_pulse_states()
    mood_rows = fetch_pulse_moods(limit=80)
    return compute_pulse_snapshot(orders, pulse_states, mood_rows)


def apply_pulse_action(req: PulseActionRequest) -> PulseActionResponse:
    """Persist retention action (bonus, day_off, fix_condition) and return refreshed pulse."""
    applied, note_uz = apply_pulse_action_db(req.line_id, req.action_type)
    if not applied:
        raise KeyError(f"Patok topilmadi: {req.line_id}")
    return PulseActionResponse(
        applied=True,
        line_id=req.line_id,
        action_type=req.action_type,
        note_uz=note_uz,
        pulse=get_pulse(),
    )


def simulate_pulse_mood(req: PulseMoodSimRequest) -> PulseResponse:
    """Insert a 1-click Telegram shift mood response into SQLite and recalculate pulse."""
    raw_orders = fetch_all_orders()
    if not any(str(r["line_id"]) == req.line_id for r in raw_orders):
        raise KeyError(f"Patok topilmadi: {req.line_id}")

    comment = req.comment_uz.strip()
    if not comment:
        pool = SIMULATED_MOOD_COMMENTS.get(req.mood, [])
        existing_cnt = len(fetch_pulse_moods(limit=80))
        comment = pool[existing_cnt % len(pool)] if pool else ""

    insert_pulse_mood(req.line_id, req.mood, comment)
    return get_pulse()
