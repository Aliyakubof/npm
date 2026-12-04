from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest
from pypdf import PdfReader

from app.core.db import init_db
from app.main import app


@pytest.fixture()
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture()
async def isolated_client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[httpx.AsyncClient]:
    """Provide an isolated ASGI HTTP client backed by temporary DB, cache, and artifacts."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "ai_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    init_db()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client


@pytest.mark.anyio
async def test_http_pipeline_streaming_and_artifacts(
    isolated_client: httpx.AsyncClient,
) -> None:
    # 1. Seed & X-Process-Time-Ms / X-Request-ID observability headers
    seed_resp = await isolated_client.post("/api/system/seed")
    assert seed_resp.status_code == 200
    assert "X-Process-Time-Ms" in seed_resp.headers
    assert "X-Request-ID" in seed_resp.headers
    assert len(seed_resp.json()) == 4

    # 2. Health & SQLite WAL latency check
    health_resp = await isolated_client.get("/api/health")
    assert health_resp.status_code == 200
    health = health_resp.json()
    assert health["status"] == "ok"
    assert health["db_mode"] == "WAL"
    assert health["gemini_model"] == "gemini-4-hydrogen"
    assert health["avg_latency_ms"] < 50.0

    # 3. Sync evaluate + deterministic fallback + local cache hit
    payload = {
        "title": "Zero-Downtime Schema Expand-Contract Migration",
        "category": "architecture",
        "payload": "Dual-write migration with idempotency keys, WAL indexing, timeout budget, and circuit breaker fallback.",
    }
    eval_resp = await isolated_client.post("/api/analyzer/evaluate", json=payload)
    assert eval_resp.status_code == 200
    record = eval_resp.json()
    assert record["verdict"] == "PRODUCTION_READY"
    assert record["risk_score"] <= 25
    assert record["source_mode"] == "deterministic-fallback"

    cached_resp = await isolated_client.post("/api/analyzer/evaluate", json=payload)
    assert cached_resp.status_code == 200
    assert cached_resp.json()["source_mode"] == "local-cache"

    # 4. SSE streaming evaluation
    async with isolated_client.stream(
        "POST",
        "/api/analyzer/evaluate/stream",
        json={
            "title": "Streaming Circuit Breaker Pipeline",
            "category": "ai-pipeline",
            "payload": "Structured JSON schema validation with timeout circuit breaker and deterministic cache fallback.",
        },
    ) as stream_resp:
        assert stream_resp.status_code == 200
        chunks = [chunk async for chunk in stream_resp.aiter_text()]
        body = "".join(chunks)
        assert "event: status" in body
        assert "event: delta" in body
        assert "event: completed" in body

    # 5. PPTX pitch deck & PDF report generation + HTTP download endpoints
    deck_resp = await isolated_client.post("/api/system/pitch-deck")
    assert deck_resp.status_code == 200
    deck = deck_resp.json()
    assert deck["slide_count"] == 3
    assert Path(deck["file_path"]).exists()

    pdf_resp = await isolated_client.post("/api/system/report-pdf")
    assert pdf_resp.status_code == 200
    pdf = pdf_resp.json()
    assert pdf["page_count"] >= 1
    assert len(PdfReader(pdf["file_path"]).pages) == pdf["page_count"]

    dl_deck = await isolated_client.get(deck["download_url"])
    assert dl_deck.status_code == 200
    assert len(dl_deck.content) > 1000

    dl_pdf = await isolated_client.get(pdf["download_url"])
    assert dl_pdf.status_code == 200
    assert dl_pdf.content.startswith(b"%PDF")

    missing_resp = await isolated_client.get("/api/system/artifacts/unknown")
    assert missing_resp.status_code == 404
