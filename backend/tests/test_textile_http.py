from __future__ import annotations

import base64
from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest

from app.core.db import init_db
from app.features.textile.repository import seed_textile_data
from app.main import app


@pytest.fixture()
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture()
async def textile_http_client(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> AsyncIterator[httpx.AsyncClient]:
    """Isolated ASGI HTTP client for full Textile Copilot endpoint integration tests."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "textile_http.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "textile_http_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "0")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    init_db()
    seed_textile_data(reset=True)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client


@pytest.mark.anyio
async def test_full_textile_http_demo_flow_and_artifacts(
    textile_http_client: httpx.AsyncClient,
) -> None:
    # 1. Dashboard & observability headers
    dash_resp = await textile_http_client.get("/api/textile/dashboard")
    assert dash_resp.status_code == 200
    assert "X-Process-Time-Ms" in dash_resp.headers
    assert "X-Request-ID" in dash_resp.headers
    dash = dash_resp.json()
    assert dash["kpi"]["total_orders"] == 8
    initial_risk = dash["kpi"]["total_money_at_risk_usd"]
    assert initial_risk > 1500.0

    # 2. Presets
    presets_resp = await textile_http_client.get("/api/textile/presets")
    assert presets_resp.status_code == 200
    presets = presets_resp.json()
    assert len(presets) == 4

    # 3. Ingest voice/jargon preset -> pripiska alert + refreshed dashboard
    ingest_resp = await textile_http_client.post(
        "/api/textile/ingest",
        json={
            "sender_name": presets[0]["sender_name"],
            "channel": presets[0]["channel"],
            "message_text": presets[0]["message_text"],
        },
    )
    assert ingest_resp.status_code == 200
    ingested = ingest_resp.json()
    assert ingested["parsed"]["order_id"] == "NMN-2401"
    assert ingested["parsed"]["brigadir_piece_rate_earned_uzs"] > 0
    assert any(a["anomaly_type"] == "PRIPISKA_OR_HIDDEN_DEFECT" for a in ingested["new_alerts"])

    # 4. Simulate What-If on RED NMN-2402 -> Apply Decision -> Verify live board improves
    sim_payload = {
        "order_id": "NMN-2402",
        "extra_overlock": 1,
        "extra_raspashivka": 1,
        "overtime_hours": 2.5,
        "subcontract_qty": 250,
        "resolve_blocker": True,
    }
    sim_resp = await textile_http_client.post("/api/textile/simulate", json=sim_payload)
    assert sim_resp.status_code == 200
    sim = sim_resp.json()
    assert sim["before_status"] == "RED"
    assert sim["after_status"] in ("GREEN", "YELLOW")
    assert sim["net_benefit_usd"] > 0.0

    apply_resp = await textile_http_client.post("/api/textile/apply", json=sim_payload)
    assert apply_resp.status_code == 200
    applied = apply_resp.json()
    assert applied["applied"] is True
    nmn2402_after = next(o for o in applied["dashboard"]["orders"] if o["order_id"] == "NMN-2402")
    assert nmn2402_after["status"] in ("GREEN", "YELLOW")
    assert applied["dashboard"]["kpi"]["total_money_at_risk_usd"] < initial_risk

    # 5. Ingest pure base64 audio clip offline
    fake_ogg = base64.b64encode(b"OggS\x00\x02fake-voice-clip").decode("ascii")
    audio_resp = await textile_http_client.post(
        "/api/textile/ingest",
        json={
            "sender_name": "Brigadir Ovoz",
            "channel": "telegram_voice",
            "message_text": "",
            "audio_base64": fake_ogg,
            "audio_mime_type": "audio/ogg",
        },
    )
    assert audio_resp.status_code == 200
    assert "ovozli_xabar" in audio_resp.json()["parsed"]["detected_jargon_terms"]

    # 6. Telegram status, slash commands, & webhook update ingestion
    tg_status = await textile_http_client.get("/api/textile/telegram/status")
    assert tg_status.status_code == 200
    tg_json = tg_status.json()
    assert tg_json["mode"] == "simulator-only"
    assert tg_json["polling_active"] is False

    tg_cmd = await textile_http_client.post(
        "/api/textile/telegram/webhook",
        json={
            "update_id": 1000,
            "message": {
                "chat": {"id": 999111},
                "from": {"first_name": "Rahbar"},
                "text": "/holat",
            },
        },
    )
    assert tg_cmd.status_code == 200
    assert tg_cmd.json()["processed_count"] == 0

    tg_webhook = await textile_http_client.post(
        "/api/textile/telegram/webhook",
        json={
            "update_id": 1001,
            "message": {
                "chat": {"id": 999111},
                "from": {"first_name": "Dilshod", "username": "dilshod_usta"},
                "text": "2-liniya NMN-2402 xudida zamok tugadi, 180 ta tikildi, OTK 150 ta",
            },
        },
    )
    assert tg_webhook.status_code == 200
    assert tg_webhook.json()["processed_count"] == 1

    # 7. Reset Demo restores clean initial Namangan state
    reset_resp = await textile_http_client.post("/api/textile/reset")
    assert reset_resp.status_code == 200
    assert len(reset_resp.json()["recent_reports"]) == 0

    # 8. 10-Slide Pitch Deck & PDF Report HTTP export + binary download
    deck_resp = await textile_http_client.post("/api/textile/pitch-deck")
    assert deck_resp.status_code == 200
    assert deck_resp.json()["item_count"] == 10
    dl_deck = await textile_http_client.get(deck_resp.json()["download_url"])
    assert dl_deck.status_code == 200
    assert len(dl_deck.content) > 20_000

    pdf_resp = await textile_http_client.post("/api/textile/report-pdf")
    assert pdf_resp.status_code == 200
    dl_pdf = await textile_http_client.get(pdf_resp.json()["download_url"])
    assert dl_pdf.status_code == 200
    assert dl_pdf.content.startswith(b"%PDF")

    # 9. Error codes (404 / 400)
    assert (await textile_http_client.get("/api/textile/artifacts/nope")).status_code == 404
    assert (
        await textile_http_client.post(
            "/api/textile/simulate",
            json={"order_id": "NMN-9999"},
        )
    ).status_code == 404
    assert (
        await textile_http_client.post(
            "/api/textile/ingest",
            json={"sender_name": "Bad", "channel": "ledger_photo", "image_base64": "!!!"},
        )
    ).status_code == 400
