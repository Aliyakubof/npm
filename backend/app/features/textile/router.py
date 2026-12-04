from __future__ import annotations

import hmac
from typing import Any

from fastapi import (
    APIRouter,
    BackgroundTasks,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.responses import FileResponse

from app.core.config import get_settings
from app.features.auth.service import CurrentManager
from app.features.textile.repository import get_data_version
from app.features.textile.schemas import (
    ApplyDecisionResponse,
    DashboardResponse,
    FactorySettingsUpdateRequest,
    IngestRequest,
    IngestResponse,
    OrderCreateRequest,
    OrderUpdateRequest,
    SimulationRequest,
    SimulationResponse,
    SkillUpsertRequest,
    SubcontractorCreateRequest,
    TelegramStatusResponse,
    TelegramSyncResponse,
    TextileArtifactResponse,
)
from app.features.textile.service import (
    apply_what_if_decision,
    create_real_order,
    create_real_subcontractor,
    delete_real_order,
    delete_real_skill,
    delete_real_subcontractor,
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    ingest_report,
    resolve_textile_artifact,
    simulate_what_if,
    update_real_factory_settings,
    update_real_order,
    upsert_real_skill,
)
from app.features.textile.telegram_bridge import (
    get_telegram_status,
    notify_managers_decision_applied,
    notify_managers_report_confirmed,
    poll_telegram_once,
    process_telegram_update,
)

router = APIRouter(prefix="/api/textile", tags=["textile-copilot"])


def _matches_etag(if_none_match: str | None, current_etag: str) -> bool:
    if not if_none_match:
        return False
    tokens = [part.strip() for part in if_none_match.split(",")]
    return current_etag in tokens or "*" in tokens


@router.get("/dashboard", response_model=DashboardResponse)
async def api_textile_dashboard(
    request: Request,
    response: Response,
    _user: CurrentManager,
) -> DashboardResponse | Response:
    """Return real operational dashboard with ETag/304 fast-path (<25ms local)."""
    version = get_data_version()
    etag = f'W/"textile-v{version}"'
    if _matches_etag(request.headers.get("if-none-match"), etag):
        return Response(
            status_code=status.HTTP_304_NOT_MODIFIED,
            headers={"ETag": etag, "Cache-Control": "private, no-cache"},
        )

    dash = get_dashboard()
    response.headers["ETag"] = f'W/"textile-v{dash.data_version}"'
    response.headers["Cache-Control"] = "private, no-cache"
    return dash


@router.post("/orders", response_model=DashboardResponse, status_code=status.HTTP_201_CREATED)
async def api_textile_create_order(
    payload: OrderCreateRequest,
    _user: CurrentManager,
) -> DashboardResponse:
    """Create a real production order."""
    try:
        return create_real_order(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.patch("/orders/{order_id}", response_model=DashboardResponse)
async def api_textile_update_order(
    order_id: str,
    payload: OrderUpdateRequest,
    _user: CurrentManager,
) -> DashboardResponse:
    """Update fields of an existing production order."""
    try:
        return update_real_order(order_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/orders/{order_id}", response_model=DashboardResponse)
async def api_textile_delete_order(
    order_id: str,
    _user: CurrentManager,
) -> DashboardResponse:
    """Delete an existing production order."""
    try:
        return delete_real_order(order_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put("/settings", response_model=DashboardResponse)
async def api_textile_update_settings(
    payload: FactorySettingsUpdateRequest,
    _user: CurrentManager,
) -> DashboardResponse:
    """Update factory name, exchange rate, and weekly cashflow baseline."""
    return update_real_factory_settings(payload)


@router.post("/skills", response_model=DashboardResponse)
async def api_textile_upsert_skill(
    payload: SkillUpsertRequest,
    _user: CurrentManager,
) -> DashboardResponse:
    """Add or update real operator skill counts."""
    return upsert_real_skill(payload)


@router.delete("/skills/{skill_code}", response_model=DashboardResponse)
async def api_textile_delete_skill(
    skill_code: str,
    _user: CurrentManager,
) -> DashboardResponse:
    """Delete an operator skill entry."""
    try:
        return delete_real_skill(skill_code)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/subcontractors", response_model=DashboardResponse, status_code=status.HTTP_201_CREATED)
async def api_textile_create_subcontractor(
    payload: SubcontractorCreateRequest,
    _user: CurrentManager,
) -> DashboardResponse:
    """Register a verified partner sewing workshop."""
    return create_real_subcontractor(payload)


@router.delete("/subcontractors/{partner_id}", response_model=DashboardResponse)
async def api_textile_delete_subcontractor(
    partner_id: str,
    _user: CurrentManager,
) -> DashboardResponse:
    """Delete a registered partner workshop."""
    try:
        return delete_real_subcontractor(partner_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/ingest", response_model=IngestResponse)
async def api_textile_ingest(
    payload: IngestRequest,
    background_tasks: BackgroundTasks,
    _user: CurrentManager,
) -> IngestResponse:
    """Ingest floor text/dictation or ledger photo, detect balance issues, and notify managers asynchronously."""
    try:
        res = ingest_report(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    background_tasks.add_task(
        notify_managers_report_confirmed,
        res,
        payload.sender_name,
        res.parsed.transcript_uz or payload.message_text,
    )
    return res


@router.post("/simulate", response_model=SimulationResponse)
async def api_textile_simulate(
    payload: SimulationRequest,
    _user: CurrentManager,
) -> SimulationResponse:
    """Run deterministic What-If operational intervention with grounded Uzbek AI decision."""
    try:
        return simulate_what_if(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/apply", response_model=ApplyDecisionResponse)
async def api_textile_apply(
    payload: SimulationRequest,
    background_tasks: BackgroundTasks,
    _user: CurrentManager,
) -> ApplyDecisionResponse:
    """Apply approved What-If decision to live SQLite state and notify managers asynchronously."""
    try:
        res = apply_what_if_decision(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    background_tasks.add_task(notify_managers_decision_applied, res)
    return res


@router.get("/telegram/status", response_model=TelegramStatusResponse)
async def api_telegram_status(
    _user: CurrentManager,
) -> TelegramStatusResponse:
    """Check whether a live Telegram Bot token is configured."""
    return get_telegram_status()


@router.post("/telegram/webhook", response_model=TelegramSyncResponse)
async def api_telegram_webhook(
    update: dict[str, Any],
    request: Request,
) -> TelegramSyncResponse:
    """Receive standard Telegram Bot API Update JSON (verified by optional secret header)."""
    secret = get_settings().telegram_webhook_secret
    if secret:
        incoming_secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if not hmac.compare_digest(incoming_secret, secret):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid Telegram webhook secret.")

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
async def api_telegram_poll_once(
    _user: CurrentManager,
) -> TelegramSyncResponse:
    """Pull latest pending Telegram Bot updates via getUpdates."""
    return poll_telegram_once()


@router.post("/pitch-deck", response_model=TextileArtifactResponse)
async def api_textile_pitch_deck(
    _user: CurrentManager,
) -> TextileArtifactResponse:
    """Generate PowerPoint deck populated strictly with live DB data."""
    tg = get_telegram_status()
    return export_pitch_deck(bot_username=tg.bot_username)


@router.post("/report-pdf", response_model=TextileArtifactResponse)
async def api_textile_report_pdf(
    _user: CurrentManager,
) -> TextileArtifactResponse:
    """Generate executive PDF operational report populated strictly with live DB data."""
    return export_pdf_report()


@router.get("/artifacts/{artifact_name}")
async def api_textile_download_artifact(
    artifact_name: str,
    _user: CurrentManager,
) -> FileResponse:
    """Download generated textile deck (.pptx) or executive report (.pdf)."""
    tg = get_telegram_status()
    resolved = resolve_textile_artifact(artifact_name, bot_username=tg.bot_username)
    if resolved is None:
        raise HTTPException(status_code=404, detail=f"Unknown textile artifact: {artifact_name}")
    path, media_type, filename = resolved
    return FileResponse(path=path, media_type=media_type, filename=filename)
