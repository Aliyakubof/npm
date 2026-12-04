from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi import HTTPException
from pypdf import PdfReader
from starlette.requests import Request

from app.core.db import get_db, init_db
from app.features.auth.repository import create_session, ensure_env_admin_user
from app.features.auth.service import SESSION_COOKIE_NAME, require_manager
from app.features.opportunities.schemas import (
    FactoryPassportRequest,
    GrantDraftRequest,
    JobPostRequest,
)
from app.features.opportunities.service import (
    build_factory_passport_pdf,
    generate_grant_draft,
    generate_job_post,
    get_buyer_brief,
    get_skills_gap,
    list_grants,
)
from app.features.textile.repository import seed_textile_data
from app.main import app


@pytest.fixture()
def isolated_opportunities_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Isolate SQLite DB, cache, and admin user in deterministic fallback mode."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "opp_test.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "opp_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    monkeypatch.setenv("ADMIN_USERNAME", "admin")
    monkeypatch.setenv("ADMIN_PASSWORD", "admin123")
    init_db()
    seed_textile_data(reset=True)
    ensure_env_admin_user()
    return tmp_path


def test_opportunities_routes_registered_and_auth_protected(
    isolated_opportunities_env: Path,
) -> None:
    paths = set(app.openapi()["paths"].keys())
    expected = {
        "/api/opportunities/skills-gap",
        "/api/opportunities/job-post",
        "/api/opportunities/buyer-brief",
        "/api/opportunities/factory-passport",
        "/api/opportunities/grants",
        "/api/opportunities/grant-draft",
    }
    assert expected.issubset(paths)

    anon_req = Request(
        {
            "type": "http",
            "method": "GET",
            "scheme": "http",
            "path": "/api/opportunities/skills-gap",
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
            "path": "/api/opportunities/skills-gap",
            "headers": [(b"cookie", f"{SESSION_COOKIE_NAME}={token}".encode())],
            "query_string": b"",
        }
    )
    resolved = require_manager(auth_req)
    assert resolved.username == "admin"


def test_skills_gap_penalties_and_full_staff_empty_state(
    isolated_opportunities_env: Path,
) -> None:
    gap = get_skills_gap()
    by_code = {item.skill_code: item for item in gap.items}

    # bichuvchi has 12/12, so present >= required must be excluded
    assert "bichuvchi" not in by_code
    assert by_code["overlock"].penalty_pct_per_worker == 8.0
    assert by_code["raspashivka"].penalty_pct_per_worker == 7.0
    assert by_code["dazmolchi"].penalty_pct_per_worker == 5.0
    assert gap.total_missing_workers > 0
    assert gap.total_daily_loss_uzs > 0

    post_en = generate_job_post(JobPostRequest(skill="overlock", lang="en"))
    assert "Namangan" in post_en.post_text
    assert post_en.source_mode == "deterministic-fallback"

    with pytest.raises(KeyError):
        generate_job_post(JobPostRequest(skill="nonexistent_role", lang="uz"))

    with get_db() as conn:
        conn.execute("UPDATE textile_skills SET present_count = required_count")

    empty_gap = get_skills_gap()
    assert empty_gap.items == []
    assert empty_gap.total_missing_workers == 0


def test_factory_passport_single_page_pdf_and_buyer_brief(
    isolated_opportunities_env: Path,
) -> None:
    brief = get_buyer_brief()
    assert brief.total_daily_capacity_units > 0
    assert brief.active_orders_count == 8
    assert str(brief.total_daily_capacity_units) in brief.buyer_letter_en.replace(",", "")

    for lang in ("en", "uz", "ru"):
        req = FactoryPassportRequest(lang=lang)
        pdf_bytes = build_factory_passport_pdf(lang=req.lang)
        assert pdf_bytes.startswith(b"%PDF-")
        reader = PdfReader(io.BytesIO(pdf_bytes))
        assert len(reader.pages) == 1
        extracted = reader.pages[0].extract_text() or ""
        assert "Namangan Trikotaj Fabrikasi" in extracted


def test_grants_demo_metadata_and_grant_draft(isolated_opportunities_env: Path) -> None:
    grants_res = list_grants()
    assert 4 <= len(grants_res.grants) <= 5
    for grant in grants_res.grants:
        assert grant.is_demo is True
        assert grant.source_url.startswith("https://")
        assert grant.last_verified

    draft = generate_grant_draft(
        GrantDraftRequest(grant_id=grants_res.grants[0].grant_id, lang="ru")
    )
    assert draft.is_demo is True
    assert draft.source_mode == "deterministic-fallback"
    assert len(draft.draft_text) > 40

    with pytest.raises(KeyError):
        generate_grant_draft(GrantDraftRequest(grant_id="missing-grant", lang="uz"))
