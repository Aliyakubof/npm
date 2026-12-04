from __future__ import annotations

from pathlib import Path

from app.core.config import get_settings
from app.features.textile.ai_copilot import (
    generate_simulation_advice_uz,
    parse_brigadir_report,
)
from app.features.textile.artifacts import (
    generate_textile_pdf_report,
    generate_textile_pitch_deck,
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
from app.features.textile.repository import (
    apply_order_intervention,
    apply_parsed_report,
    create_order,
    create_subcontractor,
    delete_order,
    delete_skill,
    delete_subcontractor,
    ensure_textile_defaults,
    fetch_all_orders,
    fetch_all_subcontractors,
    fetch_dashboard_snapshot,
    fetch_order_by_id,
    get_factory_settings,
    update_factory_settings,
    update_order,
    upsert_skill,
)
from app.features.textile.schemas import (
    ApplyDecisionResponse,
    DashboardResponse,
    FactorySettingsUpdateRequest,
    IngestRequest,
    IngestResponse,
    InputChannel,
    OrderCreateRequest,
    OrderUpdateRequest,
    ParsedBrigadirReport,
    RuntimeTelemetry,
    SimulationRequest,
    SimulationResponse,
    SkillUpsertRequest,
    SourceMode,
    SubcontractorCreateRequest,
    TextileArtifactResponse,
)


def get_dashboard() -> DashboardResponse:
    """Build complete real-time director dashboard over a single SQLite read (< 25ms locally)."""
    cfg = get_settings()
    (
        factory_settings,
        raw_orders,
        raw_skills,
        subcontractors,
        reports,
        data_version,
        public_url,
        wal_mode,
    ) = fetch_dashboard_snapshot(report_limit=20)

    orders = [compute_order_summary(r) for r in raw_orders]
    orders.sort(
        key=lambda o: (
            0 if o.status == "RED" else (1 if o.status == "YELLOW" else 2),
            -o.money_at_risk_usd,
        )
    )
    alerts = detect_balance_alerts(orders)
    skills = compute_skill_load(raw_skills)
    cashflow = compute_cashflow_30d(orders, factory_settings)
    kpi = compute_dashboard_kpi(orders, cashflow)

    top_scenarios = (
        build_costed_scenarios(orders[0], orders, factory_settings, subcontractors)
        if orders
        else []
    )

    return DashboardResponse(
        factory_name=factory_settings.factory_name,
        currency_rate_uzs=factory_settings.currency_rate_uzs,
        settings=factory_settings,
        data_version=data_version,
        public_url=public_url,
        kpi=kpi,
        orders=orders,
        balance_alerts=alerts,
        skills=skills,
        cashflow_30d=cashflow,
        recent_reports=reports,
        subcontractors=subcontractors,
        ai_top_scenarios=top_scenarios,
        runtime=RuntimeTelemetry(
            gemini_model=cfg.gemini_model,
            vertex_express_active=cfg.gemini_use_vertexai,
            live_api_configured=bool(cfg.gemini_api_key),
            demo_fallback_enabled=cfg.demo_fallback,
            db_mode=wal_mode,
        ),
    )


def preview_brigadir_report(
    req: IngestRequest,
) -> tuple[ParsedBrigadirReport, SourceMode, float]:
    """Transcribe/parse a brigadir report via Gemini/fallback without persisting to SQLite."""
    ensure_textile_defaults()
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
    """Persist a report into SQLite and compute updated alerts & dashboard."""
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
        None,
    )
    scenarios = (
        build_costed_scenarios(target_order, dash.orders, dash.settings, dash.subcontractors)
        if target_order is not None
        else []
    )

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
    target_raw = fetch_order_by_id(req.order_id)
    if target_raw is None:
        raise KeyError(f"Buyurtma topilmadi: {req.order_id}")

    factory_settings = get_factory_settings()
    raw_orders = fetch_all_orders()
    subcontractors = fetch_all_subcontractors()
    all_orders = [compute_order_summary(r) for r in raw_orders]
    target_order = compute_order_summary(target_raw)
    sim_math = simulate_intervention_math(
        target_order,
        req,
        all_orders,
        factory_settings,
        subcontractors,
    )
    scenarios = build_costed_scenarios(target_order, all_orders, factory_settings, subcontractors)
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


def create_real_order(req: OrderCreateRequest) -> DashboardResponse:
    create_order(req)
    return get_dashboard()


def update_real_order(order_id: str, req: OrderUpdateRequest) -> DashboardResponse:
    updated = update_order(order_id, req)
    if updated is None:
        raise KeyError(f"Buyurtma topilmadi: {order_id}")
    return get_dashboard()


def delete_real_order(order_id: str) -> DashboardResponse:
    deleted = delete_order(order_id)
    if not deleted:
        raise KeyError(f"Buyurtma topilmadi: {order_id}")
    return get_dashboard()


def update_real_factory_settings(req: FactorySettingsUpdateRequest) -> DashboardResponse:
    update_factory_settings(req)
    return get_dashboard()


def upsert_real_skill(req: SkillUpsertRequest) -> DashboardResponse:
    upsert_skill(req)
    return get_dashboard()


def delete_real_skill(skill_code: str) -> DashboardResponse:
    deleted = delete_skill(skill_code)
    if not deleted:
        raise KeyError(f"Lavozim topilmadi: {skill_code}")
    return get_dashboard()


def create_real_subcontractor(req: SubcontractorCreateRequest) -> DashboardResponse:
    create_subcontractor(req)
    return get_dashboard()


def delete_real_subcontractor(partner_id: str) -> DashboardResponse:
    deleted = delete_subcontractor(partner_id)
    if not deleted:
        raise KeyError(f"Hamkor topilmadi: {partner_id}")
    return get_dashboard()


def export_pitch_deck(bot_username: str | None = None) -> TextileArtifactResponse:
    return generate_textile_pitch_deck(get_dashboard(), bot_username=bot_username)


def export_pdf_report() -> TextileArtifactResponse:
    return generate_textile_pdf_report(get_dashboard())


def resolve_textile_artifact(
    artifact_name: str,
    bot_username: str | None = None,
) -> tuple[Path, str, str] | None:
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
            export_pitch_deck(bot_username=bot_username)
        else:
            export_pdf_report()
    return path, media_type, filename
