from __future__ import annotations

from fastapi import APIRouter, HTTPException, Response

from app.features.auth.service import CurrentManager
from app.features.opportunities.schemas import (
    BuyerBriefResponse,
    FactoryPassportRequest,
    GrantDraftRequest,
    GrantDraftResponse,
    GrantsResponse,
    JobPostRequest,
    JobPostResponse,
    SkillsGapResponse,
)
from app.features.opportunities.service import (
    build_factory_passport_pdf,
    generate_grant_draft,
    generate_job_post,
    get_buyer_brief,
    get_skills_gap,
    list_grants,
)

router = APIRouter(prefix="/api/opportunities", tags=["opportunities"])


@router.get("/skills-gap", response_model=SkillsGapResponse)
async def api_opportunities_skills_gap(_user: CurrentManager) -> SkillsGapResponse:
    """Return understaffed skills and deterministic daily output/wage losses."""
    return get_skills_gap()


@router.post("/job-post", response_model=JobPostResponse)
async def api_opportunities_job_post(
    payload: JobPostRequest,
    _user: CurrentManager,
) -> JobPostResponse:
    """Generate a concise hiring vacancy post for a deficient skill."""
    try:
        return generate_job_post(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/buyer-brief", response_model=BuyerBriefResponse)
async def api_opportunities_buyer_brief(_user: CurrentManager) -> BuyerBriefResponse:
    """Return live SQLite factory metrics and English outreach letter for buyers."""
    return get_buyer_brief()


@router.post("/factory-passport")
async def api_opportunities_factory_passport(
    payload: FactoryPassportRequest,
    _user: CurrentManager,
) -> Response:
    """Stream a single-page live SQLite Factory Passport directly as application/pdf."""
    pdf_bytes = build_factory_passport_pdf(lang=payload.lang)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="factory_passport_{payload.lang}.pdf"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/grants", response_model=GrantsResponse)
async def api_opportunities_grants(_user: CurrentManager) -> GrantsResponse:
    """Return support & grant template cards flagged with is_demo metadata."""
    return list_grants()


@router.post("/grant-draft", response_model=GrantDraftResponse)
async def api_opportunities_grant_draft(
    payload: GrantDraftRequest,
    _user: CurrentManager,
) -> GrantDraftResponse:
    """Draft a grant application foundation using live factory metrics."""
    try:
        return generate_grant_draft(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
