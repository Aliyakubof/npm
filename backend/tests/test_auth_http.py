from __future__ import annotations

import re
from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest

from app.core.db import init_db
from app.features.auth.repository import ensure_env_admin_user
from app.features.textile.repository import ensure_textile_defaults
from app.main import app


@pytest.fixture()
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture()
async def auth_http_client(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> AsyncIterator[httpx.AsyncClient]:
    """Isolated HTTP client for verifying password auth, Telegram linking, and OTP login."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "auth_http.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "auth_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "auth_artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "fake-token-for-test")
    monkeypatch.setenv("ADMIN_USERNAME", "rahbar")
    monkeypatch.setenv("ADMIN_PASSWORD", "Parol#2026")
    init_db()
    ensure_textile_defaults()
    ensure_env_admin_user()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client


@pytest.mark.anyio
async def test_auth_password_telegram_link_otp_and_logout_flow(
    auth_http_client: httpx.AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.features.textile.telegram_bridge as tg_mod

    sent_messages: list[tuple[int, str]] = []
    monkeypatch.setattr(tg_mod, "_CACHED_BOT_USERNAME", "TestTekstilBot")
    monkeypatch.setattr(
        tg_mod,
        "_send_telegram_reply",
        lambda _token, chat_id, text: sent_messages.append((chat_id, text)) or True,
    )

    # 1. Initial /api/auth/me is unauthenticated
    me0 = await auth_http_client.get("/api/auth/me")
    assert me0.status_code == 200
    assert me0.json()["authenticated"] is False
    assert me0.json()["auth_configured"] is True

    # 2. Wrong password returns 401
    bad_login = await auth_http_client.post(
        "/api/auth/login",
        json={"username": "rahbar", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    # 3. Correct password sets HttpOnly cookie and unlocks /api/textile/dashboard
    good_login = await auth_http_client.post(
        "/api/auth/login",
        json={"username": "rahbar", "password": "Parol#2026"},
    )
    assert good_login.status_code == 200
    assert good_login.json()["authenticated"] is True
    set_cookie = good_login.headers.get("set-cookie", "")
    assert "tekstil_session=" in set_cookie
    assert "HttpOnly" in set_cookie or "httponly" in set_cookie.lower()
    assert (await auth_http_client.get("/api/textile/dashboard")).status_code == 200

    # 4. Generate Telegram link token and bind via /boglash
    link_resp = await auth_http_client.post("/api/auth/telegram-link")
    assert link_resp.status_code == 200
    link_data = link_resp.json()
    assert link_data["deep_link"] == f"https://t.me/TestTekstilBot?start=link_{link_data['token']}"

    # Stranger cannot request /kirish
    tg_mod.process_telegram_update(
        {"message": {"chat": {"id": 111}, "from": {"first_name": "Begona"}, "text": "/kirish"}}
    )
    assert "faqat bog'langan menejerlar" in sent_messages[-1][1].lower()

    # Bind real manager chat 888999
    tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 888999},
                "from": {"first_name": "Rahbar"},
                "text": link_data["command_text"],
            }
        }
    )
    assert "Muvaffaqiyatli bog'landi" in sent_messages[-1][1]

    # 5. Logout revokes session cookie
    logout_resp = await auth_http_client.post("/api/auth/logout")
    assert logout_resp.status_code == 200
    assert logout_resp.json()["authenticated"] is False
    assert (await auth_http_client.get("/api/textile/dashboard")).status_code == 401

    # 6. Bound manager gets 6-digit OTP via /kirish and logs in once
    sent_messages.clear()
    tg_mod.process_telegram_update(
        {"message": {"chat": {"id": 888999}, "from": {"first_name": "Rahbar"}, "text": "/kirish"}}
    )
    otp_match = re.search(r"\b(\d{6})\b", sent_messages[-1][1])
    assert otp_match is not None
    code = otp_match.group(1)

    otp_login = await auth_http_client.post(
        "/api/auth/login-telegram",
        json={"code": code},
    )
    assert otp_login.status_code == 200
    assert otp_login.json()["authenticated"] is True
    assert otp_login.json()["user"]["telegram_linked"] is True

    # Reusing the same 6-digit OTP must fail
    reuse_resp = await auth_http_client.post(
        "/api/auth/login-telegram",
        json={"code": code},
    )
    assert reuse_resp.status_code == 401

    # 7. Unlinking Telegram revokes /kirish privilege
    unlink_resp = await auth_http_client.delete("/api/auth/telegram-link")
    assert unlink_resp.status_code == 200
    assert unlink_resp.json()["user"]["telegram_linked"] is False
    sent_messages.clear()
    tg_mod.process_telegram_update(
        {"message": {"chat": {"id": 888999}, "from": {"first_name": "Rahbar"}, "text": "/kirish"}}
    )
    assert "faqat bog'langan menejerlar" in sent_messages[-1][1].lower()
