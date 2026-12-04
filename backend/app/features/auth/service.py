from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status

from app.features.auth.repository import (
    ensure_env_admin_user,
    get_user_by_session,
    has_configured_users,
)
from app.features.auth.schemas import ManagerUserInfo

SESSION_COOKIE_NAME = "tekstil_session"
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60


def extract_session_token(request: Request) -> str | None:
    cookie_val = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_val and cookie_val.strip():
        return cookie_val.strip()
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token
    return None


def is_secure_request(request: Request) -> bool:
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    return request.url.scheme == "https" or forwarded_proto == "https"


def resolve_current_manager(request: Request) -> ManagerUserInfo | None:
    token = extract_session_token(request)
    if not token:
        return None
    return get_user_by_session(token)


def ensure_auth_ready() -> bool:
    """Guarantee env admin credentials are synced when DB is initialized or reset during tests."""
    ensure_env_admin_user()
    return has_configured_users()


def require_manager(request: Request) -> ManagerUserInfo:
    user = resolve_current_manager(request)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Avval tizimga kiring.",
        )
    return user


CurrentManager = Annotated[ManagerUserInfo, Depends(require_manager)]
