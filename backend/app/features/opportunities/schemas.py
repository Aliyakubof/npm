from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.features.textile.schemas import SourceMode

LangCode = Literal["uz", "ru", "en"]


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
    """Aggregated staffing deficits and daily production loss computed on the backend."""

    factory_name: str
    total_missing_workers: int = Field(..., ge=0)
    total_daily_lost_units: int = Field(..., ge=0)
    total_daily_loss_uzs: int = Field(..., ge=0)
    items: list[SkillGapItem] = Field(default_factory=list)


class JobPostRequest(BaseModel):
    """Request to generate a short hiring announcement for an understaffed skill."""

    skill: str = Field(..., min_length=2, max_length=64)
    lang: LangCode = "uz"


class JobPostResponse(BaseModel):
    """Generated vacancy copy ready to copy-paste."""

    skill: str
    lang: LangCode
    missing_count: int = Field(..., ge=0)
    post_text: str
    source_mode: SourceMode


class FactoryPassportRequest(BaseModel):
    """PDF export request with target language (defaults to English for international buyers)."""

    lang: LangCode = "en"


class BuyerBriefResponse(BaseModel):
    """Factual SQLite-backed metrics + ready English outreach letter for foreign buyers."""

    factory_name: str
    total_daily_capacity_units: int = Field(..., ge=0)
    active_orders_count: int = Field(..., ge=0)
    on_time_pct: float = Field(..., ge=0.0, le=100.0)
    total_present_workers: int = Field(..., ge=0)
    total_required_workers: int = Field(..., ge=0)
    buyer_letter_en: str


class GrantItem(BaseModel):
    """Support / grant card with explicit verification metadata (is_demo for template items)."""

    grant_id: str
    title: LocalizedText
    benefit: LocalizedText
    deadline: LocalizedText
    requirements: LocalizedText
    fit_reason: LocalizedText
    fit_badge: bool = True
    source_url: str
    last_verified: str
    is_demo: bool = True


class GrantsResponse(BaseModel):
    """List of support & grant templates tailored to factory profile."""

    grants: list[GrantItem]


class GrantDraftRequest(BaseModel):
    """Request to draft a short grant application rationale from live factory metrics."""

    grant_id: str = Field(..., min_length=2, max_length=64)
    lang: LangCode = "uz"


class GrantDraftResponse(BaseModel):
    """Short grant application foundation text grounded in SQLite numbers."""

    grant_id: str
    lang: LangCode
    draft_text: str
    source_mode: SourceMode
    is_demo: bool = True
