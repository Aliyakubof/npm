from __future__ import annotations

from fastapi import APIRouter, HTTPException, Response, status

from app.features.auth.service import CurrentManager
from app.features.opportunities.schemas import (
    AgentPlanResponse,
    AgentRunRequest,
    AgentRunResponse,
    BuyerBriefResponse,
    CandidateApplyRequest,
    CandidateRecord,
    CandidatesListResponse,
    CandidateStatusUpdateResponse,
    FactoryPassportRequest,
    FactoryProfile,
    FactoryProfileUpdate,
    GrantDraftRequest,
    GrantDraftResponse,
    GrantsResponse,
    JobPostRequest,
    JobPostResponse,
    SkillsGapResponse,
    UpdateCandidateStatusRequest,
)
from app.features.opportunities.service import (
    apply_candidate,
    build_factory_passport_pdf,
    generate_grant_draft,
    generate_job_post,
    get_agent_plan,
    get_buyer_brief,
    get_factory_profile,
    get_skills_gap,
    list_candidates,
    list_grants,
    run_autopilot_agent,
    update_candidate_status,
    update_factory_profile,
)

router = APIRouter(prefix="/api/opportunities", tags=["opportunities"])


@router.get("/factory-profile", response_model=FactoryProfile)
async def api_opportunities_get_factory_profile() -> FactoryProfile:
    """Public endpoint: return active factory profile for Header, /apply, and docs."""
    return get_factory_profile()


@router.put("/factory-profile", response_model=FactoryProfile)
async def api_opportunities_update_factory_profile(
    payload: FactoryProfileUpdate,
    _user: CurrentManager,
) -> FactoryProfile:
    """Manager-only update for factory name, region, specialization, phone, and Telegram."""
    return update_factory_profile(payload)


@router.post("/apply", response_model=CandidateRecord, status_code=status.HTTP_201_CREATED)
async def api_opportunities_apply(payload: CandidateApplyRequest) -> CandidateRecord:
    """Public endpoint: accept an operator's job application into SQLite textile_candidates."""
    return apply_candidate(payload)


@router.get("/candidates", response_model=CandidatesListResponse)
async def api_opportunities_candidates(_user: CurrentManager) -> CandidatesListResponse:
    """List real job applicants stored in SQLite (newest first)."""
    return list_candidates()


@router.patch("/candidates/{candidate_id}/status", response_model=CandidateStatusUpdateResponse)
async def api_opportunities_update_candidate_status(
    candidate_id: int,
    payload: UpdateCandidateStatusRequest,
    _user: CurrentManager,
) -> CandidateStatusUpdateResponse:
    """Transition applicant stage (INTERVIEW / HIRED / REJECTED); HIRED increments skill (+1)."""
    try:
        return update_candidate_status(candidate_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/agent/plan", response_model=AgentPlanResponse)
async def api_opportunities_agent_plan(_user: CurrentManager) -> AgentPlanResponse:
    """Inspect SQLite and summarize autopilot actions available right now."""
    return get_agent_plan()


@router.post("/agent/run", response_model=AgentRunResponse)
async def api_opportunities_agent_run(
    payload: AgentRunRequest,
    _user: CurrentManager,
) -> AgentRunResponse:
    """Execute closed-loop autopilot workflow across skills, Telegram, PDF & PQ-407."""
    return run_autopilot_agent(payload)


@router.get("/skills-gap", response_model=SkillsGapResponse)
async def api_opportunities_skills_gap(_user: CurrentManager) -> SkillsGapResponse:
    """Return understaffed skills and deterministic daily output/wage losses."""
    return get_skills_gap()


@router.post("/job-post", response_model=JobPostResponse)
async def api_opportunities_job_post(
    payload: JobPostRequest,
    _user: CurrentManager,
) -> JobPostResponse:
    """Generate a concise vacancy post with /apply link and publish to Telegram."""
    try:
        return generate_job_post(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/buyer-brief", response_model=BuyerBriefResponse)
async def api_opportunities_buyer_brief(_user: CurrentManager) -> BuyerBriefResponse:
    """Return live SQLite factory metrics, B2B showcase rows, and English letter."""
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
    """Return verified official government and international support programs."""
    return list_grants()


@router.post("/grant-draft", response_model=GrantDraftResponse)
async def api_opportunities_grant_draft(
    payload: GrantDraftRequest,
    _user: CurrentManager,
) -> GrantDraftResponse:
    """Draft a grant application rationale using live factory metrics."""
    try:
        return generate_grant_draft(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
