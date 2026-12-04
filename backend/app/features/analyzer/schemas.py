from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

VerdictLiteral = Literal["PRODUCTION_READY", "HARDENING_RECOMMENDED", "CRITICAL_RISK"]


class EvaluationRequest(BaseModel):
    """Input contract for evaluating a vertical-slice architecture or spec payload."""

    title: str = Field(..., min_length=3, max_length=140, description="Scenario or component title")
    category: Literal["architecture", "security", "performance", "ai-pipeline"] = Field(
        default="architecture",
        description="Vertical domain category",
    )
    payload: str = Field(
        ..., min_length=10, max_length=8000, description="System spec, diff, or telemetry input"
    )


class AiAnalysisPayload(BaseModel):
    """Structured JSON output contract enforced on Gemini API responses and fallback engine."""

    verdict: VerdictLiteral = Field(description="Overall production readiness verdict")
    risk_score: int = Field(ge=0, le=100, description="Risk score where 0 is safest and 100 is critical")
    summary: str = Field(description="Concise 1-sentence senior engineering assessment")
    recommendations: list[str] = Field(
        min_length=1, max_length=5, description="Actionable senior engineering remediations"
    )


class EvaluationRecord(BaseModel):
    """Persisted evaluation entity returned by API endpoints."""

    id: int
    title: str
    category: str
    payload: str
    verdict: str
    risk_score: int = Field(..., ge=0, le=100)
    latency_ms: float
    source_mode: str
    summary: str
    recommendations: list[str]
    created_at: str


class SystemDiagnostics(BaseModel):
    """Live runtime telemetry snapshot exposed by /api/health."""

    status: str
    app_name: str
    version: str
    db_mode: str
    gemini_model: str
    total_evaluations: int
    avg_latency_ms: float
    live_api_configured: bool
    deterministic_fallback_enabled: bool


class PitchDeckResponse(BaseModel):
    """Metadata returned after generating a .pptx presentation artifact."""

    file_path: str
    download_url: str
    slide_count: int
    generated_from_records: int


class PdfReportResponse(BaseModel):
    """Metadata returned after generating a .pdf executive report artifact."""

    file_path: str
    download_url: str
    page_count: int
    generated_from_records: int
