from __future__ import annotations

import json
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from google import genai
from pptx import Presentation
from pptx.util import Inches, Pt
from pypdf import PdfReader
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas

from app.core.config import get_settings
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.resilience import RECOVERABLE_LLM_ERRORS, DeterministicResilienceEngine
from app.features.analyzer.schemas import (
    AiAnalysisPayload,
    EvaluationRecord,
    EvaluationRequest,
    PdfReportResponse,
    PitchDeckResponse,
    SystemDiagnostics,
)

logger = get_logger("hackathon.analyzer")

SEED_SCENARIOS: list[dict[str, str]] = [
    {
        "title": "Real-Time Payment & Order Outbox Pipeline",
        "category": "architecture",
        "payload": "FastAPI ingest endpoint writing orders to PostgreSQL and publishing Kafka events via transactional outbox with idempotency keys and exponential backoff consumers.",
    },
    {
        "title": "Multi-Tenant JWT & Webhook Signature Verification",
        "category": "security",
        "payload": "Webhook receiver validating HMAC-SHA256 signatures with constant-time compare, replay-window timestamp enforcement (300s), and tenant-scoped RBAC claims.",
    },
    {
        "title": "High-Concurrency Vector + SQL Hybrid Query Engine",
        "category": "performance",
        "payload": "Hybrid retrieval combining reciprocal rank fusion with covering B-tree indexes, connection pooling, and local LRU cache for hot embeddings under 25ms p95.",
    },
    {
        "title": "Autonomous Multi-Agent Triage & Verification Loop",
        "category": "ai-pipeline",
        "payload": "Structured JSON agent pipeline with schema enforcement, tool-call sandboxing, timeout circuit breaker, and deterministic content-hash replay fallback.",
    },
]

CATEGORY_PLAYBOOKS: dict[str, list[str]] = {
    "architecture": [
        "Enforce idempotency keys at the ingress boundary before state mutation.",
        "Decouple side-effects via transactional outbox or background worker queue.",
        "Keep domain invariants inside the aggregate service boundary.",
    ],
    "security": [
        "Validate webhook/token signatures with constant-time comparison (hmac.compare_digest).",
        "Bind every query to explicit tenant_id scope at the repository layer.",
        "Enforce strict payload size and rate-limit budgets on public endpoints.",
    ],
    "performance": [
        "Eliminate N+1 lookups with batched key queries and covering indexes.",
        "Bound external I/O with explicit p95 timeouts and local content-addressed caching.",
        "Keep write transactions short under WAL mode to prevent reader blocking.",
    ],
    "ai-pipeline": [
        "Enforce strict Pydantic JSON schema validation on all model outputs.",
        "Wrap live model calls in a circuit breaker with deterministic cache fallback.",
        "Record token latency and source_mode telemetry per request.",
    ],
}


def _build_prompt(req: EvaluationRequest) -> str:
    return (
        "Analyze the following system specification as a Staff Engineer. "
        "Provide a verdict (PRODUCTION_READY, HARDENING_RECOMMENDED, or CRITICAL_RISK), "
        "a numeric risk_score (0..100), a concise 1-sentence summary, and 3 concrete actions.\n"
        f"Title: {req.title}\nCategory: {req.category}\nSpecification:\n{req.payload}"
    )


def _deterministic_analyze(req: EvaluationRequest) -> dict[str, Any]:
    text_lower = req.payload.lower()
    positive_signals = sum(
        1
        for kw in (
            "idempoten",
            "outbox",
            "hmac",
            "constant-time",
            "index",
            "cache",
            "circuit",
            "timeout",
            "wal",
            "fallback",
            "rbac",
            "schema",
        )
        if kw in text_lower
    )
    hazard_signals = sum(
        1
        for kw in ("eval(", "raw sql", "no timeout", "global state", "select *", "plaintext", "sleep(")
        if kw in text_lower
    )
    risk_score = max(8, min(92, 48 - (positive_signals * 7) + (hazard_signals * 18)))

    if risk_score <= 25:
        verdict = "PRODUCTION_READY"
    elif risk_score <= 55:
        verdict = "HARDENING_RECOMMENDED"
    else:
        verdict = "CRITICAL_RISK"

    validated = AiAnalysisPayload(
        verdict=verdict,
        risk_score=risk_score,
        summary=(
            f"[{req.category.upper()}] Evaluated '{req.title}' ({len(req.payload)} chars): "
            f"detected {positive_signals} resilience patterns and {hazard_signals} risk triggers."
        ),
        recommendations=CATEGORY_PLAYBOOKS.get(req.category, CATEGORY_PLAYBOOKS["architecture"]),
    )
    return validated.model_dump()


def _create_genai_client() -> genai.Client:
    settings = get_settings()
    return genai.Client(
        vertexai=settings.gemini_use_vertexai,
        api_key=settings.gemini_api_key,
        http_options={"timeout": int(settings.ai_timeout_seconds * 1000)},
    )


def _call_gemini_live(req: EvaluationRequest) -> dict[str, Any]:
    settings = get_settings()
    client = _create_genai_client()
    prompt = _build_prompt(req)
    if settings.gemini_use_vertexai:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config={
                "response_mime_type": "application/json",
                "response_schema": AiAnalysisPayload,
            },
        )
        if not response.text:
            raise ValueError("Vertex AI Express returned empty response text")
        validated = AiAnalysisPayload.model_validate_json(response.text)
        return validated.model_dump()

    interaction = client.interactions.create(
        model=settings.gemini_model,
        input=prompt,
        response_format=AiAnalysisPayload.model_json_schema(),
        response_mime_type="application/json",
        api_version="v1beta",
        timeout=settings.ai_timeout_seconds,
    )
    if not interaction.output_text:
        raise ValueError("Gemini Interactions API returned empty output_text")
    validated = AiAnalysisPayload.model_validate_json(interaction.output_text)
    return validated.model_dump()


def _persist_evaluation(
    req: EvaluationRequest,
    result: dict[str, Any],
    source_mode: str,
    elapsed_ms: float,
) -> EvaluationRecord:
    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO evaluations (
                title, category, payload, verdict, risk_score,
                latency_ms, source_mode, summary, recommendations_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                req.title,
                req.category,
                req.payload,
                result["verdict"],
                int(result["risk_score"]),
                elapsed_ms,
                source_mode,
                result["summary"],
                json.dumps(result["recommendations"], ensure_ascii=False),
            ),
        )
        row_id = int(cursor.lastrowid or 0)
        row = conn.execute("SELECT * FROM evaluations WHERE id = ?", (row_id,)).fetchone()
    return _row_to_record(row)


def evaluate_and_store(req: EvaluationRequest) -> EvaluationRecord:
    """Evaluate a specification using Gemini SDK with cache and deterministic fallback."""
    engine = DeterministicResilienceEngine()
    settings = get_settings()
    result, source_mode, elapsed_ms = engine.execute_with_fallback(
        namespace=req.category,
        payload=f"{req.title}::{req.payload}",
        live_fn=(lambda: _call_gemini_live(req)) if settings.gemini_api_key else None,
        fallback_fn=lambda: _deterministic_analyze(req),
    )
    return _persist_evaluation(req, result, source_mode, elapsed_ms)


def _format_sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def stream_evaluation_events(req: EvaluationRequest) -> Iterator[str]:
    """Stream SSE progress and text deltas, then emit the persisted EvaluationRecord."""
    start = time.perf_counter()
    settings = get_settings()
    engine = DeterministicResilienceEngine()
    payload_key = f"{req.title}::{req.payload}"

    yield _format_sse(
        "status",
        {"phase": "starting", "mode": "live-api" if settings.gemini_api_key else "deterministic-fallback"},
    )

    if settings.gemini_api_key:
        try:
            client = _create_genai_client()
            chunks: list[str] = []
            prompt = _build_prompt(req)
            if settings.gemini_use_vertexai:
                for chunk in client.models.generate_content_stream(
                    model=settings.gemini_model,
                    contents=prompt,
                    config={
                        "response_mime_type": "application/json",
                        "response_schema": AiAnalysisPayload,
                    },
                ):
                    if chunk.text:
                        chunks.append(chunk.text)
                        yield _format_sse("delta", {"text": chunk.text})
            else:
                for event in client.interactions.create(
                    model=settings.gemini_model,
                    input=prompt,
                    response_format=AiAnalysisPayload.model_json_schema(),
                    response_mime_type="application/json",
                    api_version="v1beta",
                    stream=True,
                    timeout=settings.ai_timeout_seconds,
                ):
                    if getattr(event, "event_type", None) == "step.delta":
                        delta = getattr(event, "delta", None)
                        if getattr(delta, "type", None) == "text" and getattr(delta, "text", None):
                            chunks.append(delta.text)
                            yield _format_sse("delta", {"text": delta.text})
            raw_json = "".join(chunks)
            validated = AiAnalysisPayload.model_validate_json(raw_json).model_dump()
            elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
            engine.store_cache(req.category, payload_key, validated)
            record = _persist_evaluation(req, validated, "live-api", elapsed_ms)
            yield _format_sse("completed", record.model_dump())
            return
        except RECOVERABLE_LLM_ERRORS as exc:
            logger.warning(
                "Streaming LLM call failed; falling back to deterministic stream",
                extra={"extra_fields": {"error": str(exc)}},
            )
            if not settings.demo_fallback:
                yield _format_sse("error", {"message": str(exc)})
                return

    result, source_mode, elapsed_ms = engine.execute_with_fallback(
        namespace=req.category,
        payload=payload_key,
        live_fn=None,
        fallback_fn=lambda: _deterministic_analyze(req),
    )
    summary_words = result["summary"].split(" ")
    for idx in range(0, len(summary_words), 4):
        piece = " ".join(summary_words[idx : idx + 4]) + " "
        yield _format_sse("delta", {"text": piece})

    record = _persist_evaluation(req, result, source_mode, elapsed_ms)
    yield _format_sse("completed", record.model_dump())


def list_evaluations(limit: int = 25) -> list[EvaluationRecord]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM evaluations ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [_row_to_record(r) for r in rows]


def seed_demo_data(reset: bool = True) -> list[EvaluationRecord]:
    if reset:
        with get_db() as conn:
            conn.execute("DELETE FROM evaluations")
    engine = DeterministicResilienceEngine()
    created: list[EvaluationRecord] = []
    for item in SEED_SCENARIOS:
        req = EvaluationRequest(**item)
        result, source_mode, elapsed_ms = engine.execute_with_fallback(
            namespace=req.category,
            payload=f"{req.title}::{req.payload}",
            live_fn=None,
            fallback_fn=lambda r=req: _deterministic_analyze(r),
        )
        created.append(_persist_evaluation(req, result, source_mode, elapsed_ms))
    return list(reversed(created))


def get_diagnostics() -> SystemDiagnostics:
    settings = get_settings()
    with get_db() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS cnt, COALESCE(AVG(latency_ms), 0.0) AS avg_lat FROM evaluations"
        ).fetchone()
        wal = conn.execute("PRAGMA journal_mode;").fetchone()[0]
    return SystemDiagnostics(
        status="ok",
        app_name=settings.app_name,
        version=settings.version,
        db_mode=str(wal).upper(),
        gemini_model=settings.gemini_model,
        total_evaluations=int(row["cnt"]),
        avg_latency_ms=round(float(row["avg_lat"]), 2),
        live_api_configured=bool(settings.gemini_api_key),
        deterministic_fallback_enabled=settings.demo_fallback,
    )


def _records_for_artifact(limit: int = 10) -> list[EvaluationRecord]:
    records = list_evaluations(limit=limit)
    if not records:
        records = seed_demo_data(reset=False)
    return records


def generate_pitch_deck() -> PitchDeckResponse:
    """Generate a 3-slide PowerPoint pitch deck from live diagnostics and ledger records."""
    settings = get_settings()
    records = _records_for_artifact(limit=10)
    diag = get_diagnostics()

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    slide1 = prs.slides.add_slide(prs.slide_layouts[0])
    slide1.shapes.title.text = settings.app_name
    slide1.placeholders[1].text = (
        f"Vertical Slice Architecture • FastAPI Async + SQLite {diag.db_mode} + React 19 + {diag.gemini_model}"
    )

    slide2 = prs.slides.add_slide(prs.slide_layouts[1])
    slide2.shapes.title.text = "System Architecture & Live Telemetry"
    tf2 = slide2.placeholders[1].text_frame
    tf2.text = f"Persistence Mode: SQLite {diag.db_mode} (Sub-50ms Local Reads/Writes)"
    for line in (
        f"Evaluated Scenarios: {diag.total_evaluations} verified runs",
        f"Average Processing Latency: {diag.avg_latency_ms} ms",
        f"AI Resilience: {diag.gemini_model} + Deterministic Fallback ({diag.deterministic_fallback_enabled})",
    ):
        p = tf2.add_paragraph()
        p.text = line
        p.level = 0

    slide3 = prs.slides.add_slide(prs.slide_layouts[1])
    slide3.shapes.title.text = "Verified Vertical Slice Scenarios"
    tf3 = slide3.placeholders[1].text_frame
    first = records[0]
    tf3.text = f"[{first.verdict}] {first.title} (Risk: {first.risk_score}/100, {first.latency_ms}ms)"
    for rec in records[1:5]:
        p = tf3.add_paragraph()
        p.text = f"[{rec.verdict}] {rec.title} (Risk: {rec.risk_score}/100, {rec.latency_ms}ms)"
        p.font.size = Pt(18)

    out_path: Path = settings.artifacts_dir / "hackathon_pitch_deck.pptx"
    prs.save(str(out_path))
    return PitchDeckResponse(
        file_path=str(out_path),
        download_url="/api/system/artifacts/pitch-deck",
        slide_count=len(prs.slides),
        generated_from_records=len(records),
    )


def generate_pdf_report() -> PdfReportResponse:
    """Generate a structured PDF engineering audit report using reportlab and verify with pypdf."""
    settings = get_settings()
    records = _records_for_artifact(limit=10)
    diag = get_diagnostics()

    out_path: Path = settings.artifacts_dir / "hackathon_report.pdf"
    c = canvas.Canvas(str(out_path), pagesize=letter)
    _width, height = letter

    y = height - 0.8 * inch
    c.setFont("Helvetica-Bold", 16)
    c.drawString(0.75 * inch, y, f"{settings.app_name} — Executive Technical Report")
    y -= 0.3 * inch

    c.setFont("Helvetica", 10)
    c.drawString(
        0.75 * inch,
        y,
        f"DB: SQLite {diag.db_mode} | Model: {diag.gemini_model} | Records: {diag.total_evaluations} | Avg Latency: {diag.avg_latency_ms} ms",
    )
    y -= 0.4 * inch

    for rec in records[:6]:
        if y < 1.4 * inch:
            c.showPage()
            y = height - 0.8 * inch
        c.setFont("Helvetica-Bold", 11)
        c.drawString(
            0.75 * inch,
            y,
            f"#{rec.id} [{rec.verdict}] {rec.title[:70]} (Risk {rec.risk_score}/100, {rec.source_mode})",
        )
        y -= 0.2 * inch
        c.setFont("Helvetica", 9)
        c.drawString(0.9 * inch, y, rec.summary[:105])
        y -= 0.18 * inch
        for action in rec.recommendations[:2]:
            c.drawString(1.05 * inch, y, f"- {action[:95]}")
            y -= 0.16 * inch
        y -= 0.14 * inch

    c.save()
    page_count = len(PdfReader(str(out_path)).pages)
    return PdfReportResponse(
        file_path=str(out_path),
        download_url="/api/system/artifacts/report-pdf",
        page_count=page_count,
        generated_from_records=len(records),
    )


def resolve_artifact_path(artifact_name: str) -> tuple[Path, str, str] | None:
    """Resolve an allowlisted artifact key to its filesystem path, media type, and filename."""
    settings = get_settings()
    catalog: dict[str, tuple[str, str]] = {
        "pitch-deck": (
            "hackathon_pitch_deck.pptx",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ),
        "report-pdf": ("hackathon_report.pdf", "application/pdf"),
    }
    entry = catalog.get(artifact_name)
    if entry is None:
        return None
    filename, media_type = entry
    path = settings.artifacts_dir / filename
    if not path.exists():
        if artifact_name == "pitch-deck":
            generate_pitch_deck()
        else:
            generate_pdf_report()
    return path, media_type, filename


def _row_to_record(row: Any) -> EvaluationRecord:
    return EvaluationRecord(
        id=int(row["id"]),
        title=str(row["title"]),
        category=str(row["category"]),
        payload=str(row["payload"]),
        verdict=str(row["verdict"]),
        risk_score=int(row["risk_score"]),
        latency_ms=float(row["latency_ms"]),
        source_mode=str(row["source_mode"]),
        summary=str(row["summary"]),
        recommendations=json.loads(row["recommendations_json"]),
        created_at=str(row["created_at"]),
    )
