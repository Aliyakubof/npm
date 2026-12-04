from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.features.textile.schemas import (
    DashboardResponse,
    DemoPreset,
    IngestRequest,
    IngestResponse,
    SimulationRequest,
    SimulationResponse,
    TextileArtifactResponse,
)
from app.features.textile.service import (
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    ingest_report,
    list_presets,
    reset_textile_demo,
    resolve_textile_artifact,
    simulate_what_if,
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
        return ingest_report(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/simulate", response_model=SimulationResponse)
async def api_textile_simulate(payload: SimulationRequest) -> SimulationResponse:
    """Run deterministic What-If operational intervention with grounded Uzbek AI decision."""
    try:
        return simulate_what_if(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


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
