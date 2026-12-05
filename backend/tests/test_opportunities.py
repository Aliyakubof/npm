from __future__ import annotations

import io
from collections.abc import Coroutine
from pathlib import Path
from typing import Any, TypeVar

import httpx
import pytest
from fastapi import HTTPException
from pypdf import PdfReader
from starlette.requests import Request

from app.core.config import DEFAULT_PUBLIC_APP_URL, TELEGRAM_JOB_CHANNEL, get_settings
from app.core.db import get_db, init_db
from app.features.auth.repository import create_session, ensure_env_admin_user
from app.features.auth.service import SESSION_COOKIE_NAME, require_manager
from app.features.opportunities.router import (
    api_opportunities_apply,
    api_opportunities_candidates,
    api_opportunities_get_factory_profile,
    api_opportunities_update_candidate_status,
    api_opportunities_update_factory_profile,
)
from app.features.opportunities.router import (
    router as opportunities_router,
)
from app.features.opportunities.schemas import (
    AgentRunRequest,
    CandidateApplyRequest,
    FactoryPassportRequest,
    FactoryProfileUpdate,
    GrantDraftRequest,
    JobPostRequest,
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
from app.features.textile.repository import seed_textile_data
from app.features.textile.service import get_dashboard
from app.main import app


@pytest.fixture()
def isolated_opportunities_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Isolate SQLite DB, cache, and admin user in deterministic fallback mode."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "opp_test.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "opp_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("PUBLIC_APP_URL", DEFAULT_PUBLIC_APP_URL)
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    monkeypatch.setenv("ADMIN_USERNAME", "admin")
    monkeypatch.setenv("ADMIN_PASSWORD", "admin123")
    init_db()
    seed_textile_data(reset=True)
    ensure_env_admin_user()
    return tmp_path


_T = TypeVar("_T")


def _run_sync_coro(coro: Coroutine[Any, Any, _T]) -> _T:
    """Drive a non-blocking FastAPI async handler synchronously without spawning event-loop sockets."""
    try:
        coro.send(None)
    except StopIteration as done:
        return done.value  # type: ignore[return-value]
    coro.close()
    raise AssertionError("Expected synchronous coroutine completion")


def test_opportunities_routes_auth_and_public_apply(
    isolated_opportunities_env: Path,
) -> None:
    paths = set(app.openapi()["paths"].keys())
    expected = {
        "/api/opportunities/factory-profile",
        "/api/opportunities/apply",
        "/api/opportunities/candidates",
        "/api/opportunities/candidates/{candidate_id}/status",
        "/api/opportunities/agent/plan",
        "/api/opportunities/agent/run",
        "/api/opportunities/skills-gap",
        "/api/opportunities/job-post",
        "/api/opportunities/buyer-brief",
        "/api/opportunities/factory-passport",
        "/api/opportunities/grants",
        "/api/opportunities/grant-draft",
    }
    assert expected.issubset(paths)

    # /api/opportunities/apply must not enforce require_manager dependency
    apply_route = next(
        r
        for r in opportunities_router.routes
        if getattr(r, "path", None) == "/api/opportunities/apply"
    )
    assert all(
        getattr(dep, "call", None) is not require_manager
        for dep in apply_route.dependant.dependencies  # type: ignore[attr-defined]
    )

    cand_route = next(
        r
        for r in opportunities_router.routes
        if getattr(r, "path", None) == "/api/opportunities/candidates"
    )
    assert any(
        getattr(dep, "call", None) is require_manager
        for dep in cand_route.dependant.dependencies  # type: ignore[attr-defined]
    )

    # Router endpoint functions: public apply succeeds without user; manager endpoints require auth
    created = _run_sync_coro(
        api_opportunities_apply(
            CandidateApplyRequest(
                full_name="Dilnoza Karimova",
                phone="+998901234567",
                skill="overlock",
                experience_years=4,
                note="4-ip overlok",
            )
        )
    )
    assert created.status == "NEW"
    assert created.full_name == "Dilnoza Karimova"

    anon_req = Request(
        {
            "type": "http",
            "method": "GET",
            "scheme": "http",
            "path": "/api/opportunities/candidates",
            "headers": [],
            "query_string": b"",
        }
    )
    with pytest.raises(HTTPException) as exc_info:
        require_manager(anon_req)
    assert exc_info.value.status_code == 401

    user = ensure_env_admin_user()
    assert user is not None
    token = create_session(user.id)
    auth_req = Request(
        {
            "type": "http",
            "method": "GET",
            "scheme": "http",
            "path": "/api/opportunities/candidates",
            "headers": [(b"cookie", f"{SESSION_COOKIE_NAME}={token}".encode())],
            "query_string": b"",
        }
    )
    resolved = require_manager(auth_req)
    assert resolved.username == "admin"

    listed = _run_sync_coro(api_opportunities_candidates(resolved))
    assert len(listed.candidates) == 1
    assert listed.candidates[0].id == created.id

    # Public GET /api/opportunities/factory-profile works without auth; PUT requires manager
    pub_profile = _run_sync_coro(api_opportunities_get_factory_profile())
    assert pub_profile.factory_name

    put_profile_route = next(
        r
        for r in opportunities_router.routes
        if getattr(r, "path", None) == "/api/opportunities/factory-profile"
        and "PUT" in (getattr(r, "methods", set()) or set())
    )
    assert any(
        getattr(dep, "call", None) is require_manager
        for dep in put_profile_route.dependant.dependencies  # type: ignore[attr-defined]
    )

    updated = _run_sync_coro(
        api_opportunities_update_factory_profile(
            FactoryProfileUpdate(
                factory_name="Andijon Baraka Tekstil",
                region="Andijon",
                specialization="Sport kiyimlari",
                contact_phone="+998917776655",
                telegram_channel="https://t.me/andijon_tikuv_ish",
            ),
            resolved,
        )
    )
    assert updated.telegram_channel == "@andijon_tikuv_ish"
    assert get_factory_profile().factory_name == "Andijon Baraka Tekstil"

    with pytest.raises(HTTPException) as not_found_exc:
        _run_sync_coro(
            api_opportunities_update_candidate_status(
                999999,
                UpdateCandidateStatusRequest(status="INTERVIEW"),
                resolved,
            )
        )
    assert not_found_exc.value.status_code == 404


def test_real_candidate_pipeline_telegram_cta_and_idempotent_hire(
    isolated_opportunities_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    gap = get_skills_gap()
    by_code = {item.skill_code: item for item in gap.items}

    assert "bichuvchi" not in by_code
    assert by_code["overlock"].penalty_pct_per_worker == 8.0
    assert by_code["raspashivka"].penalty_pct_per_worker == 7.0
    assert by_code["dazmolchi"].penalty_pct_per_worker == 5.0

    # Empty candidates list initially (zero static demo items)
    assert list_candidates().candidates == []

    # Localhost PUBLIC_APP_URL puts link in body instead of inline_keyboard
    assert TELEGRAM_JOB_CHANNEL == "@orifjanovv700"
    assert get_settings().PUBLIC_APP_URL == "http://localhost:5173"

    captured_calls: list[dict[str, Any]] = []

    class _OkResp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {"ok": True, "result": {"message_id": 777}}

    def _mock_ok_post(_self: Any, url: str, *, json: dict[str, Any]) -> _OkResp:
        captured_calls.append({"url": url, "json": json})
        return _OkResp()

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "123456:fake-token")
    monkeypatch.setattr(httpx.Client, "post", _mock_ok_post)

    post_localhost = generate_job_post(JobPostRequest(skill="overlock", lang="uz"))
    assert post_localhost.sent_live is True
    assert post_localhost.post_url == "https://t.me/orifjanovv700/777"
    assert post_localhost.apply_url == "http://localhost:5173/apply?skill=overlock"
    assert "http://localhost:5173/apply?skill=overlock" in post_localhost.post_text
    assert "reply_markup" not in captured_calls[-1]["json"]

    # HTTPS PUBLIC_APP_URL attaches inline_keyboard button
    monkeypatch.setenv("PUBLIC_APP_URL", "https://tekstil.uz")
    post_https = generate_job_post(JobPostRequest(skill="overlock", lang="uz"))
    assert post_https.apply_url == "https://tekstil.uz/apply?skill=overlock"
    assert captured_calls[-1]["json"]["reply_markup"] == {
        "inline_keyboard": [
            [{"text": "📝 Ariza topshirish", "url": "https://tekstil.uz/apply?skill=overlock"}]
        ]
    }

    # Telegram error resilience
    def _mock_err_post(_self: Any, url: str, *, json: dict[str, Any]) -> Any:
        req = httpx.Request("POST", url)
        resp = httpx.Response(
            400,
            request=req,
            json={"ok": False, "description": "Bad Request: need administrator rights in the channel chat"},
        )
        raise httpx.HTTPStatusError("400", request=req, response=resp)

    monkeypatch.setattr(httpx.Client, "post", _mock_err_post)
    post_err = generate_job_post(JobPostRequest(skill="raspashivka", lang="uz"))
    assert post_err.sent_live is False
    assert post_err.telegram_error is not None
    assert "admin" in post_err.telegram_error.lower()
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("PUBLIC_APP_URL", DEFAULT_PUBLIC_APP_URL)

    # Real candidate workflow: apply (NEW) -> INTERVIEW -> HIRED (+1 skill) -> idempotent HIRED
    c1 = apply_candidate(
        CandidateApplyRequest(
            full_name="Sardor Toshev",
            phone="+998912223344",
            skill="overlock",
            experience_years=5,
            note="Tayyor smena",
        )
    )
    c2 = apply_candidate(
        CandidateApplyRequest(
            full_name="Madina Alimova",
            phone="+998935556677",
            skill="dazmolchi",
            experience_years=2,
            note="",
        )
    )
    all_cands = list_candidates().candidates
    assert [c.id for c in all_cands] == [c2.id, c1.id]

    dash_before = get_dashboard()
    ov_before = next(s for s in dash_before.skills if s.skill_code == "overlock")
    nmn2401_before = next(o for o in dash_before.orders if o.order_id == "NMN-2401")

    # Step 1: move c1 to INTERVIEW (must NOT change textile_skills)
    iv_res = update_candidate_status(
        c1.id, UpdateCandidateStatusRequest(status="INTERVIEW")
    )
    assert iv_res.candidate.status == "INTERVIEW"
    assert iv_res.skill_updated is False
    ov_mid = next(s for s in get_dashboard().skills if s.skill_code == "overlock")
    assert ov_mid.present_count == ov_before.present_count

    # Step 2: move c1 to HIRED (must increment textile_skills +1 & update order)
    hire_res = update_candidate_status(
        c1.id, UpdateCandidateStatusRequest(status="HIRED")
    )
    assert hire_res.candidate.status == "HIRED"
    assert hire_res.skill_updated is True
    assert hire_res.new_present == ov_before.present_count + 1
    assert hire_res.updated_order_id == "NMN-2401"

    dash_after = get_dashboard()
    ov_after = next(s for s in dash_after.skills if s.skill_code == "overlock")
    assert ov_after.present_count == ov_before.present_count + 1
    nmn2401_after = next(o for o in dash_after.orders if o.order_id == "NMN-2401")
    assert nmn2401_after.present_workers == nmn2401_before.present_workers + 1

    # Step 3: calling HIRED again must NOT double-increment!
    second_hire = update_candidate_status(
        c1.id, UpdateCandidateStatusRequest(status="HIRED")
    )
    assert second_hire.skill_updated is False
    ov_idempotent = next(s for s in get_dashboard().skills if s.skill_code == "overlock")
    assert ov_idempotent.present_count == ov_before.present_count + 1

    # Step 4: reject c2
    rej_res = update_candidate_status(
        c2.id, UpdateCandidateStatusRequest(status="REJECTED")
    )
    assert rej_res.candidate.status == "REJECTED"
    assert rej_res.skill_updated is False

    with pytest.raises(KeyError):
        update_candidate_status(999999, UpdateCandidateStatusRequest(status="INTERVIEW"))

    with get_db() as conn:
        conn.execute("UPDATE textile_skills SET present_count = required_count")
    assert get_skills_gap().items == []


def test_b2b_showcase_passport_and_official_grants_and_autopilot(
    isolated_opportunities_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "non-empty-test-key")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    brief = get_buyer_brief()
    assert brief.total_daily_capacity_units > 0
    assert brief.active_orders_count == 8
    assert len(brief.showcase_lines) == 8
    assert str(brief.total_daily_capacity_units) in brief.buyer_letter_en.replace(",", "")

    for lang in ("en", "uz", "ru"):
        req = FactoryPassportRequest(lang=lang)
        pdf_bytes = build_factory_passport_pdf(lang=req.lang)
        assert pdf_bytes.startswith(b"%PDF-")
        reader = PdfReader(io.BytesIO(pdf_bytes))
        assert len(reader.pages) == 1

    grants_res = list_grants()
    assert len(grants_res.grants) == 4
    assert all(not g.is_demo for g in grants_res.grants)

    draft = generate_grant_draft(GrantDraftRequest(grant_id="pq-407-ecommerce", lang="uz"))
    assert draft.is_demo is False
    assert "PQ-407" in draft.draft_text

    plan = get_agent_plan()
    assert plan.missing_workers > 0

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "123456:fake-token")

    class _AgentOkResp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {"ok": True, "result": {"message_id": 888}}

    monkeypatch.setattr(httpx.Client, "post", lambda *_a, **_kw: _AgentOkResp())
    agent_res = run_autopilot_agent(AgentRunRequest(lang="uz"))
    assert agent_res.sent_live is True
    assert agent_res.post_url == "https://t.me/orifjanovv700/888"
    assert agent_res.apply_url == "http://localhost:5173/apply?skill=overlock"


def test_dynamic_factory_profile_removes_all_hardcoding(
    isolated_opportunities_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    update_factory_profile(
        FactoryProfileUpdate(
            factory_name="Toshkent Global Garment",
            region="Toshkent",
            specialization="Jinsi",
            contact_phone="+998909998877",
            telegram_channel="toshkent_hr_jobs",
        )
    )
    profile = get_factory_profile()
    assert profile.telegram_channel == "@toshkent_hr_jobs"

    captured: list[dict[str, Any]] = []

    class _OkResp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {"ok": True, "result": {"message_id": 505}}

    def _capture_post(_self: Any, url: str, *, json: dict[str, Any]) -> _OkResp:
        captured.append(json)
        return _OkResp()

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "123456:fake-token")
    monkeypatch.setattr(httpx.Client, "post", _capture_post)

    job_res = generate_job_post(JobPostRequest(skill="overlock", lang="uz"))
    assert "Toshkent Global Garment" in job_res.post_text
    assert "Toshkent" in job_res.post_text
    assert "+998909998877" in job_res.post_text
    assert "Namangan" not in job_res.post_text
    assert captured[-1]["chat_id"] == "@toshkent_hr_jobs"

    brief = get_buyer_brief()
    assert brief.factory_name == "Toshkent Global Garment"
    assert brief.region == "Toshkent"
    assert brief.specialization == "Jinsi"
    assert "Toshkent Global Garment" in brief.buyer_letter_en
    assert "Namangan" not in brief.buyer_letter_en

    pdf_bytes = build_factory_passport_pdf(lang="en")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    extracted = reader.pages[0].extract_text() or ""
    assert "Toshkent Global Garment" in extracted
    assert "Namangan" not in extracted

    grant_draft = generate_grant_draft(GrantDraftRequest(grant_id="pq-407-ecommerce", lang="uz"))
    assert "Toshkent Global Garment" in grant_draft.draft_text
    assert "Jinsi" in grant_draft.draft_text
    assert "Namangan" not in grant_draft.draft_text

    # Universal grant fit reasons must never name a specific city/client
    for grant in list_grants().grants:
        combined = f"{grant.fit_reason.uz} {grant.fit_reason.ru} {grant.fit_reason.en}".lower()
        assert "namangan" not in combined
        assert "fob-контракт" not in combined

    plan = get_agent_plan()
    assert "Toshkent Global Garment" in plan.summary.uz
    assert plan.telegram_channel == "@toshkent_hr_jobs"

    agent_res = run_autopilot_agent(AgentRunRequest(lang="uz"))
    assert agent_res.telegram_channel == "@toshkent_hr_jobs"
    assert agent_res.post_url == "https://t.me/toshkent_hr_jobs/505"
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
