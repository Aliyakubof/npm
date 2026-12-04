from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, StreamingResponse

from app.features.analyzer.schemas import (
    EvaluationRecord,
    EvaluationRequest,
    PdfReportResponse,
    PitchDeckResponse,
    SystemDiagnostics,
)
from app.features.analyzer.service import (
    evaluate_and_store,
    generate_pdf_report,
    generate_pitch_deck,
    get_diagnostics,
    list_evaluations,
    resolve_artifact_path,
    seed_demo_data,
    stream_evaluation_events,
)

router = APIRouter(prefix="/api", tags=["hackathon"])


@router.get("/health", response_model=SystemDiagnostics)
def health_check() -> SystemDiagnostics:
    return get_diagnostics()


@router.get("/analyzer/items", response_model=list[EvaluationRecord])
def get_items(limit: int = 25) -> list[EvaluationRecord]:
    return list_evaluations(limit=limit)


@router.post("/analyzer/evaluate", response_model=EvaluationRecord)
def post_evaluate(req: EvaluationRequest) -> EvaluationRecord:
    return evaluate_and_store(req)


@router.post("/analyzer/evaluate/stream")
def post_evaluate_stream(req: EvaluationRequest) -> StreamingResponse:
    return StreamingResponse(
        stream_evaluation_events(req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/system/seed", response_model=list[EvaluationRecord])
def post_seed(reset: bool = True) -> list[EvaluationRecord]:
    return seed_demo_data(reset=reset)


@router.post("/system/pitch-deck", response_model=PitchDeckResponse)
def post_pitch_deck() -> PitchDeckResponse:
    return generate_pitch_deck()


@router.post("/system/report-pdf", response_model=PdfReportResponse)
def post_report_pdf() -> PdfReportResponse:
    return generate_pdf_report()


@router.get("/system/artifacts/{artifact_name}")
def download_artifact(artifact_name: str) -> FileResponse:
    resolved = resolve_artifact_path(artifact_name)
    if resolved is None:
        raise HTTPException(status_code=404, detail="Unknown artifact identifier")
    path, media_type, filename = resolved
    return FileResponse(path=path, media_type=media_type, filename=filename)
