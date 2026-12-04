from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.features.textile.schemas import (
    ApplyDecisionResponse,
    DashboardResponse,
    DemoPreset,
    IngestRequest,
    IngestResponse,
    PulseActionRequest,
    PulseActionResponse,
    PulseMoodSimRequest,
    PulseResponse,
    SimulationRequest,
    SimulationResponse,
    TelegramStatusResponse,
    TelegramSyncResponse,
    TextileArtifactResponse,
)
from app.features.textile.service import (
    apply_pulse_action,
    apply_what_if_decision,
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    get_pulse,
    ingest_report,
    list_presets,
    reset_textile_demo,
    resolve_textile_artifact,
    simulate_pulse_mood,
    simulate_what_if,
)
from app.features.textile.telegram_bridge import (
    get_telegram_status,
    notify_managers_decision_applied,
    notify_managers_report_confirmed,
    poll_telegram_once,
    process_telegram_update,
)

router = APIRouter(prefix="/api/textile", tags=["textile-copilot"])


@router.get("/dashboard", response_model=DashboardResponse)
async def api_textile_dashboard() -> DashboardResponse:
    """Return full Namangan textile operational dashboard (<50ms local)."""
    return get_dashboard()


@router.get("/presets", response_model=list[DemoPreset])
async def api_textile_presets() -> list[DemoPreset]:
    """Return 1-click Brigadir simulator demo presets."""
    return list_presets()


@router.post("/ingest", response_model=IngestResponse)
async def api_textile_ingest(payload: IngestRequest) -> IngestResponse:
    """Ingest brigadir Telegram voice/text or ledger photo, detect pripiska & refresh dashboard."""
    try:
        res = ingest_report(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    notify_managers_report_confirmed(
        res,
        payload.sender_name,
        res.parsed.transcript_uz or payload.message_text,
    )
    return res


@router.post("/simulate", response_model=SimulationResponse)
async def api_textile_simulate(payload: SimulationRequest) -> SimulationResponse:
    """Run deterministic What-If operational intervention with grounded Uzbek AI decision."""
    try:
        return simulate_what_if(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/apply", response_model=ApplyDecisionResponse)
async def api_textile_apply(payload: SimulationRequest) -> ApplyDecisionResponse:
    """Apply approved What-If decision to live SQLite state and refresh dashboard."""
    try:
        res = apply_what_if_decision(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    notify_managers_decision_applied(res)
    return res


@router.get("/telegram/status", response_model=TelegramStatusResponse)
async def api_telegram_status() -> TelegramStatusResponse:
    """Check whether a live Telegram Bot token is configured."""
    return get_telegram_status()


@router.post("/telegram/webhook", response_model=TelegramSyncResponse)
async def api_telegram_webhook(update: dict[str, Any]) -> TelegramSyncResponse:
    """Receive standard Telegram Bot API Update JSON and auto-reply with brigadir piece-rate."""
    rep_id, replied = process_telegram_update(update)
    return TelegramSyncResponse(
        processed_count=1 if (rep_id is not None or replied) else 0,
        reports_ingested=[rep_id] if rep_id is not None else [],
        reply_sent_count=1 if replied else 0,
        status_note_uz=(
            "Telegram xabari bazaga yozildi."
            if rep_id is not None
            else (
                "Telegram javobi yuborildi."
                if replied
                else "Qayta ishlanadigan xabar topilmadi."
            )
        ),
    )


@router.post("/telegram/poll-once", response_model=TelegramSyncResponse)
async def api_telegram_poll_once() -> TelegramSyncResponse:
    """Pull latest pending Telegram Bot updates via getUpdates (no public HTTPS needed)."""
    return poll_telegram_once()


@router.post("/reset", response_model=DashboardResponse)
async def api_textile_reset() -> DashboardResponse:
    """1-click reset to clean Namangan demo state."""
    return reset_textile_demo()


@router.post("/pitch-deck", response_model=TextileArtifactResponse)
async def api_textile_pitch_deck() -> TextileArtifactResponse:
    """Generate 10-slide dark-editorial PowerPoint pitch deck populated with live DB data."""
    return export_pitch_deck()


@router.post("/report-pdf", response_model=TextileArtifactResponse)
async def api_textile_report_pdf() -> TextileArtifactResponse:
    """Generate executive PDF operational report populated with live DB data."""
    return export_pdf_report()


@router.get("/artifacts/{artifact_name}")
async def api_textile_download_artifact(artifact_name: str) -> FileResponse:
    """Download generated textile pitch deck (.pptx) or executive report (.pdf)."""
    resolved = resolve_textile_artifact(artifact_name)
    if resolved is None:
        raise HTTPException(status_code=404, detail=f"Unknown textile artifact: {artifact_name}")
    path, media_type, filename = resolved
    return FileResponse(path=path, media_type=media_type, filename=filename)


@router.get("/pulse", response_model=PulseResponse)
async def api_textile_pulse() -> PulseResponse:
    """Return Team Pulse burnout & turnover radar coupled with live orders and overtime."""
    return get_pulse()


@router.post("/pulse/action", response_model=PulseActionResponse)
async def api_textile_pulse_action(payload: PulseActionRequest) -> PulseActionResponse:
    """Apply manager retention intervention (bonus, day_off, fix_condition) to a line."""
    try:
        return apply_pulse_action(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/pulse/mood-sim", response_model=PulseResponse)
async def api_textile_pulse_mood_sim(payload: PulseMoodSimRequest) -> PulseResponse:
    """Simulate a 1-click Telegram shift mood response (good/hard/tired) offline."""
    try:
        return simulate_pulse_mood(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
