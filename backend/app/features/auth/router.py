from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, Response, status

from app.features.auth.repository import (
    consume_telegram_login_code,
    create_session,
    create_telegram_link_token,
    read_public_url_meta,
    revoke_session,
    unlink_manager_telegram,
    verify_password_credentials,
)
from app.features.auth.schemas import (
    AuthStatusResponse,
    ManagerUserInfo,
    PasswordLoginRequest,
    TelegramCodeLoginRequest,
    TelegramLinkTokenResponse,
)
from app.features.auth.service import (
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    CurrentManager,
    ensure_auth_ready,
    extract_session_token,
    is_secure_request,
    resolve_current_manager,
)
from app.features.textile.telegram_bridge import get_telegram_status

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _set_session_cookie(response: Response, request: Request, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=is_secure_request(request),
        path="/",
    )


def _build_auth_status(
    authenticated: bool,
    auth_configured: bool,
    user: ManagerUserInfo | None,
) -> AuthStatusResponse:
    tg = get_telegram_status()
    return AuthStatusResponse(
        authenticated=authenticated,
        auth_configured=auth_configured,
        user=user,
        bot_username=tg.bot_username,
        bot_link=tg.bot_link,
        public_url=read_public_url_meta(),
    )


@router.get("/me", response_model=AuthStatusResponse)
async def api_auth_me(request: Request) -> AuthStatusResponse:
    """Return current session state and Telegram bot details without raising 401."""
    configured = ensure_auth_ready()
    user = resolve_current_manager(request)
    return _build_auth_status(
        authenticated=user is not None,
        auth_configured=configured,
        user=user,
    )


@router.post("/login", response_model=AuthStatusResponse)
async def api_auth_login(
    payload: PasswordLoginRequest,
    request: Request,
    response: Response,
) -> AuthStatusResponse:
    """Authenticate manager with username and password stored via PBKDF2-HMAC-SHA256."""
    configured = ensure_auth_ready()
    if not configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=".env faylda ADMIN_USERNAME va ADMIN_PASSWORD kiritilmagan.",
        )
    user = verify_password_credentials(payload.username, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Login yoki parol noto'g'ri.",
        )
    token = create_session(user.id)
    _set_session_cookie(response, request, token)
    return _build_auth_status(authenticated=True, auth_configured=True, user=user)


@router.post("/login-telegram", response_model=AuthStatusResponse)
async def api_auth_login_telegram(
    payload: TelegramCodeLoginRequest,
    request: Request,
    response: Response,
) -> AuthStatusResponse:
    """Authenticate verified manager using single-use 6-digit code from /kirish."""
    configured = ensure_auth_ready()
    user = consume_telegram_login_code(payload.code)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kod noto'g'ri yoki muddati tugagan.",
        )
    token = create_session(user.id)
    _set_session_cookie(response, request, token)
    return _build_auth_status(authenticated=True, auth_configured=configured, user=user)


@router.post("/logout", response_model=AuthStatusResponse)
async def api_auth_logout(request: Request, response: Response) -> AuthStatusResponse:
    """Revoke current session token and clear session cookie."""
    token = extract_session_token(request)
    if token:
        revoke_session(token)
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    configured = ensure_auth_ready()
    return _build_auth_status(authenticated=False, auth_configured=configured, user=None)


@router.post("/telegram-link", response_model=TelegramLinkTokenResponse)
async def api_auth_create_telegram_link(
    user: CurrentManager,
) -> TelegramLinkTokenResponse:
    """Generate a 10-minute one-time token for linking the authenticated manager's Telegram chat."""
    token = create_telegram_link_token(user.id, ttl_seconds=600)
    tg = get_telegram_status()
    deep_link = (
        f"https://t.me/{tg.bot_username}?start=link_{token}"
        if tg.bot_username
        else None
    )
    return TelegramLinkTokenResponse(
        token=token,
        command_text=f"/boglash {token}",
        deep_link=deep_link,
        expires_in_seconds=600,
    )


@router.delete("/telegram-link", response_model=AuthStatusResponse)
async def api_auth_unlink_telegram(
    user: CurrentManager,
) -> AuthStatusResponse:
    """Unbind the current manager's Telegram chat from alerts and /kirish OTP."""
    unlink_manager_telegram(user.id)
    updated_user = user.model_copy(update={"telegram_chat_id": None, "telegram_linked": False})
    return _build_auth_status(
        authenticated=True,
        auth_configured=True,
        user=updated_user,
    )
