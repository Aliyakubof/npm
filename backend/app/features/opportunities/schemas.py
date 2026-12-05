from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.features.textile.schemas import SourceMode

LangCode = Literal["uz", "ru", "en"]
CandidateStatus = Literal["NEW", "INTERVIEW", "HIRED", "REJECTED"]
CandidateStatusAction = Literal["INTERVIEW", "HIRED", "REJECTED"]


class FactoryProfile(BaseModel):
    """Configurable Uzbekistan textile factory profile stored in SQLite textile_meta."""

    factory_name: str = Field(..., min_length=2, max_length=120)
    region: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=120)
    contact_phone: str = Field(..., min_length=5, max_length=40)
    telegram_channel: str = Field(..., min_length=2, max_length=80)


class FactoryProfileUpdate(BaseModel):
    """Manager update payload for switching factory name, region, phone, or Telegram channel."""

    factory_name: str = Field(..., min_length=2, max_length=120)
    region: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=120)
    contact_phone: str = Field(..., min_length=5, max_length=40)
    telegram_channel: str = Field(..., min_length=2, max_length=80)


class LocalizedText(BaseModel):
    """Tri-lingual text bundle matching frontend UZ | RU | EN switcher."""

    uz: str
    ru: str
    en: str


class SkillGapItem(BaseModel):
    """Single understaffed role from SQLite textile_skills with daily loss estimate."""

    skill_code: str
    skill_label: LocalizedText
    required_count: int = Field(..., ge=1)
    present_count: int = Field(..., ge=0)
    missing_count: int = Field(..., ge=1)
    penalty_pct_per_worker: float = Field(..., gt=0.0)
    daily_capacity_loss_pct: float = Field(..., ge=0.0)
    daily_lost_units: int = Field(..., ge=0)
    daily_loss_uzs: int = Field(..., ge=0)


class SkillsGapResponse(BaseModel):
    """Aggregated staffing deficits and daily output loss computed from SQLite."""

    factory_name: str
    total_missing_workers: int = Field(..., ge=0)
    total_daily_lost_units: int = Field(..., ge=0)
    total_daily_loss_uzs: int = Field(..., ge=0)
    items: list[SkillGapItem] = Field(default_factory=list)


class CandidateApplyRequest(BaseModel):
    """Public job application submitted from /apply without manager authentication."""

    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=40)
    skill: str = Field(..., min_length=2, max_length=64)
    experience_years: int = Field(default=0, ge=0, le=60)
    note: str = Field(default="", max_length=500)


class CandidateRecord(BaseModel):
    """Persisted candidate application from SQLite textile_candidates."""

    id: int
    full_name: str
    phone: str
    skill: str
    skill_label: LocalizedText
    experience_years: int = Field(..., ge=0)
    note: str = ""
    status: CandidateStatus = "NEW"
    created_at: str


class CandidatesListResponse(BaseModel):
    """List of real candidate applications ordered newest first."""

    candidates: list[CandidateRecord] = Field(default_factory=list)


class UpdateCandidateStatusRequest(BaseModel):
    """Manager pipeline decision for a real candidate."""

    status: CandidateStatusAction


class CandidateStatusUpdateResponse(BaseModel):
    """Outcome of transitioning candidate status (with +1 skill update on HIRED)."""

    candidate: CandidateRecord
    skill_updated: bool = False
    new_present: int | None = None
    required_count: int | None = None
    updated_order_id: str | None = None
    updated_delay_days: float | None = None
    message: LocalizedText


class JobPostRequest(BaseModel):
    """Request to draft and publish a hiring announcement to Telegram channel."""

    skill: str = Field(..., min_length=2, max_length=64)
    lang: LangCode = "uz"
    send_to_telegram: bool = True


class JobPostResponse(BaseModel):
    """Generated vacancy copy plus live/fallback Telegram dispatch result."""

    skill: str
    lang: LangCode
    missing_count: int = Field(..., ge=0)
    post_text: str
    source_mode: SourceMode
    telegram_channel: str = "@orifjanovv700"
    telegram_url: str = "https://t.me/orifjanovv700"
    apply_url: str = "http://localhost:5173/apply"
    sent_live: bool = False
    telegram_sent_live: bool = False
    post_url: str | None = None
    telegram_error: str | None = None
    delivery_status: str = "demo-sent"


class FactoryPassportRequest(BaseModel):
    """PDF export request with target language (defaults to English for buyers)."""

    lang: LangCode = "en"


class ShowcaseLineItem(BaseModel):
    """Clean buyer-facing production line snapshot (no internal defect/blocker fields)."""

    order_id: str
    line_id: str
    product_name_en: str
    business_model: str
    total_qty: int = Field(..., ge=0)
    daily_capacity_qty: int = Field(..., ge=0)


class BuyerBriefResponse(BaseModel):
    """Factual SQLite metrics, buyer showcase rows, and English outreach letter."""

    factory_name: str
    region: str = "Namangan"
    specialization: str = "Trikotaj kiyimlar"
    contact_phone: str = "+998 90 123 45 67"
    total_daily_capacity_units: int = Field(..., ge=0)
    active_orders_count: int = Field(..., ge=0)
    on_time_pct: float = Field(..., ge=0.0, le=100.0)
    total_present_workers: int = Field(..., ge=0)
    total_required_workers: int = Field(..., ge=0)
    core_products_en: list[str] = Field(default_factory=list)
    showcase_lines: list[ShowcaseLineItem] = Field(default_factory=list)
    buyer_letter_en: str


class GrantItem(BaseModel):
    """Official government/international support program matched to factory data."""

    grant_id: str
    title: LocalizedText
    benefit: LocalizedText
    deadline: LocalizedText
    requirements: LocalizedText
    fit_reason: LocalizedText
    fit_badge: bool = True
    source_url: str
    last_verified: str
    is_demo: bool = False


class GrantsResponse(BaseModel):
    """List of support & grant programs matched to factory profile."""

    grants: list[GrantItem]


class GrantDraftRequest(BaseModel):
    """Request to draft a grant application rationale from live factory metrics."""

    grant_id: str = Field(..., min_length=2, max_length=64)
    lang: LangCode = "uz"


class GrantDraftResponse(BaseModel):
    """Grant application rationale grounded strictly in SQLite numbers."""

    grant_id: str
    lang: LangCode
    draft_text: str
    source_mode: SourceMode
    is_demo: bool = False


class AgentStepLog(BaseModel):
    """Single deterministic execution step displayed in Autopilot log."""

    step_id: str
    done: bool = True
    message: LocalizedText
    detail: LocalizedText


class AgentPlanResponse(BaseModel):
    """Live SQLite-derived autopilot action recommendation shown before execution."""

    headline: LocalizedText
    summary: LocalizedText
    missing_workers: int = Field(..., ge=0)
    affected_roles_count: int = Field(..., ge=0)
    telegram_channel: str = "@orifjanovv700"
    top_grant_id: str = "pq-407-ecommerce"


class AgentRunRequest(BaseModel):
    """Trigger closed-loop autopilot execution in current UI language."""

    lang: LangCode = "uz"


class AgentRunResponse(BaseModel):
    """Closed-loop autopilot execution report with step logs and ready artifacts."""

    status: Literal["completed"] = "completed"
    lang: LangCode
    steps: list[AgentStepLog]
    telegram_channel: str = "@orifjanovv700"
    telegram_url: str = "https://t.me/orifjanovv700"
    apply_url: str = "http://localhost:5173/apply"
    sent_live: bool = False
    telegram_sent_live: bool = False
    post_url: str | None = None
    telegram_error: str | None = None
    job_post_preview: str
    pq407_draft_preview: str
    passport_ready: bool = True
    source_mode: SourceMode
