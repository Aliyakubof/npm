from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest
from pypdf import PdfReader

from app.core.db import init_db
from app.features.auth.repository import ensure_env_admin_user
from app.features.textile.repository import ensure_textile_defaults
from app.main import app


@pytest.fixture()
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture()
async def textile_http_client(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> AsyncIterator[httpx.AsyncClient]:
    """Isolated ASGI HTTP client for full authenticated real-data Textile endpoints."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "textile_http.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "textile_http_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "0")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("TELEGRAM_WEBHOOK_SECRET", "hook-secret-xyz")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    monkeypatch.setenv("ADMIN_USERNAME", "manager")
    monkeypatch.setenv("ADMIN_PASSWORD", "StrongPass99!")
    monkeypatch.setenv("FACTORY_NAME", "Samarqand Trikotaj")
    init_db()
    ensure_textile_defaults()
    ensure_env_admin_user()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client


@pytest.mark.anyio
async def test_full_real_textile_http_crud_etag_and_artifacts(
    textile_http_client: httpx.AsyncClient,
) -> None:
    # 1. Protected dashboard rejects anonymous request
    anon_resp = await textile_http_client.get("/api/textile/dashboard")
    assert anon_resp.status_code == 401

    # 2. Authenticate via password login
    login_resp = await textile_http_client.post(
        "/api/auth/login",
        json={"username": "manager", "password": "StrongPass99!"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["authenticated"] is True

    # 3. Initial dashboard has ZERO fake orders/skills/partners + ETag works
    dash_resp = await textile_http_client.get("/api/textile/dashboard")
    assert dash_resp.status_code == 200
    assert "X-Process-Time-Ms" in dash_resp.headers
    etag1 = dash_resp.headers["ETag"]
    dash = dash_resp.json()
    assert dash["factory_name"] == "Samarqand Trikotaj"
    assert dash["kpi"]["total_orders"] == 0
    assert dash["orders"] == []
    assert dash["skills"] == []
    assert dash["subcontractors"] == []

    # Matching If-None-Match returns 304 Not Modified
    not_mod = await textile_http_client.get(
        "/api/textile/dashboard",
        headers={"If-None-Match": etag1},
    )
    assert not_mod.status_code == 304

    # 4. Settings, Skill, Partner, and Real Order CRUD
    settings_resp = await textile_http_client.put(
        "/api/textile/settings",
        json={
            "factory_name": "Real Fabrika",
            "currency_rate_uzs": 12850,
            "starting_cash_usd": 4500.0,
            "weekly_payroll_ops_usd": 2000.0,
        },
    )
    assert settings_resp.status_code == 200
    assert settings_resp.json()["factory_name"] == "Real Fabrika"

    skill_resp = await textile_http_client.post(
        "/api/textile/skills",
        json={
            "skill_code": "overlock",
            "skill_label_uz": "Overlok ustasi",
            "required_count": 10,
            "present_count": 8,
        },
    )
    assert skill_resp.status_code == 200
    assert len(skill_resp.json()["skills"]) == 1

    partner_resp = await textile_http_client.post(
        "/api/textile/subcontractors",
        json={
            "name": "Hamkor Seh 1",
            "district": "Chortoq",
            "specialty": "Polo",
            "free_daily_capacity_qty": 250,
            "cost_per_unit_usd": 0.9,
        },
    )
    assert partner_resp.status_code == 201
    partner_id = partner_resp.json()["subcontractors"][0]["partner_id"]

    order_resp = await textile_http_client.post(
        "/api/textile/orders",
        json={
            "order_id": "REAL-500",
            "client_name": "Export Mijoz",
            "product_name": "Futer xudi",
            "business_model": "FOB",
            "line_id": "2-liniya",
            "total_qty": 1600,
            "cut_qty": 900,
            "sewn_qty": 650,
            "qc_passed_qty": 580,
            "defect_qty": 20,
            "packed_qty": 540,
            "smv_minutes": 16.0,
            "assigned_workers": 14,
            "present_workers": 12,
            "absent_overlock": 2,
            "absent_raspashivka": 0,
            "deadline_days": 3,
            "order_value_usd": 18_000.0,
            "daily_penalty_pct": 2.0,
            "payment_due_days": 6,
            "piece_rate_uzs": 10_000,
            "blocker_reason": "Zamok kutilmoqda",
        },
    )
    assert order_resp.status_code == 201
    assert order_resp.json()["kpi"]["total_orders"] == 1

    # Old ETag must now return 200 with updated version
    refreshed_resp = await textile_http_client.get(
        "/api/textile/dashboard",
        headers={"If-None-Match": etag1},
    )
    assert refreshed_resp.status_code == 200
    assert refreshed_resp.headers["ETag"] != etag1

    # Duplicate order ID returns 409
    dup_resp = await textile_http_client.post(
        "/api/textile/orders",
        json={
            "order_id": "REAL-500",
            "client_name": "X",
            "product_name": "Y",
            "line_id": "1-patok",
            "total_qty": 100,
        },
    )
    assert dup_resp.status_code == 409

    # PATCH order
    patch_resp = await textile_http_client.patch(
        "/api/textile/orders/REAL-500",
        json={"deadline_days": 4},
    )
    assert patch_resp.status_code == 200

    # 5. Ingest, Simulate, Apply on real order
    ingest_resp = await textile_http_client.post(
        "/api/textile/ingest",
        json={
            "sender_name": "Dilshod",
            "channel": "telegram_text",
            "message_text": "2-liniya REAL-500: bugun 300 ta tikdik, OTK 240 ta oldi, 10 ta brak",
        },
    )
    assert ingest_resp.status_code == 200
    assert ingest_resp.json()["parsed"]["order_id"] == "REAL-500"

    sim_payload = {
        "order_id": "REAL-500",
        "extra_overlock": 2,
        "extra_raspashivka": 1,
        "overtime_hours": 2.5,
        "subcontract_qty": 300,
        "resolve_blocker": True,
    }
    sim_resp = await textile_http_client.post("/api/textile/simulate", json=sim_payload)
    assert sim_resp.status_code == 200
    assert sim_resp.json()["days_saved"] > 0.0

    apply_resp = await textile_http_client.post("/api/textile/apply", json=sim_payload)
    assert apply_resp.status_code == 200
    assert apply_resp.json()["applied"] is True

    # 6. Webhook secret verification
    bad_hook = await textile_http_client.post(
        "/api/textile/telegram/webhook",
        json={"update_id": 1, "message": {"chat": {"id": 99}, "text": "test"}},
        headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
    )
    assert bad_hook.status_code == 403

    good_hook = await textile_http_client.post(
        "/api/textile/telegram/webhook",
        json={
            "update_id": 2,
            "message": {
                "chat": {"id": 99},
                "from": {"first_name": "Usta"},
                "text": "2-liniya REAL-500 100 ta tikildi, OTK 95 ta",
            },
        },
        headers={"X-Telegram-Bot-Api-Secret-Token": "hook-secret-xyz"},
    )
    assert good_hook.status_code == 200
    assert good_hook.json()["processed_count"] == 1

    # 7. PPTX & PDF export + download
    deck_resp = await textile_http_client.post("/api/textile/pitch-deck")
    assert deck_resp.status_code == 200
    dl_deck = await textile_http_client.get(deck_resp.json()["download_url"])
    assert dl_deck.status_code == 200
    assert len(dl_deck.content) > 15_000

    pdf_resp = await textile_http_client.post("/api/textile/report-pdf")
    assert pdf_resp.status_code == 200
    dl_pdf = await textile_http_client.get(pdf_resp.json()["download_url"])
    assert dl_pdf.status_code == 200
    assert dl_pdf.content.startswith(b"%PDF")
    assert len(PdfReader(pdf_resp.json()["file_path"]).pages) == pdf_resp.json()["item_count"]

    # 8. Delete CRUD + error codes
    assert (await textile_http_client.delete(f"/api/textile/subcontractors/{partner_id}")).status_code == 200
    assert (await textile_http_client.delete("/api/textile/skills/overlock")).status_code == 200
    assert (await textile_http_client.delete("/api/textile/orders/REAL-500")).status_code == 200
    assert (await textile_http_client.delete("/api/textile/orders/REAL-500")).status_code == 404
    assert (await textile_http_client.get("/api/textile/artifacts/nope")).status_code == 404
