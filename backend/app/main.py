from __future__ import annotations

import asyncio
import contextlib
import os
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import REPO_ROOT, get_settings
from app.core.db import init_db
from app.core.logging import get_logger, request_id_var
from app.features.analyzer.router import router as analyzer_router
from app.features.auth.repository import ensure_env_admin_user
from app.features.auth.router import router as auth_router
from app.features.textile.repository import ensure_textile_defaults
from app.features.textile.router import router as textile_router
from app.features.textile.telegram_bridge import run_telegram_polling_loop

logger = get_logger("hackathon.http")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    ensure_textile_defaults()
    ensure_env_admin_user()

    tg_task: asyncio.Task[None] | None = None
    should_poll = (
        bool(os.getenv("TELEGRAM_BOT_TOKEN", "").strip())
        and os.getenv("TELEGRAM_AUTO_POLL", "1") != "0"
        and "PYTEST_CURRENT_TEST" not in os.environ
    )
    if should_poll:
        tg_task = asyncio.create_task(run_telegram_polling_loop())

    try:
        yield
    finally:
        if tg_task is not None:
            tg_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await tg_task


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        lifespan=lifespan,
    )
    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Process-Time-Ms", "X-Request-ID", "ETag"],
    )

    @app.middleware("http")
    async def observability_middleware(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_var.set(req_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
            response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
            response.headers["X-Request-ID"] = req_id
            if request.url.path.startswith("/assets/"):
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            logger.info(
                "http_request",
                extra={
                    "extra_fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": response.status_code,
                        "process_time_ms": elapsed_ms,
                    }
                },
            )
            return response
        finally:
            request_id_var.reset(token)

    app.include_router(auth_router)
    app.include_router(analyzer_router)
    app.include_router(textile_router)

    dist_dir = REPO_ROOT / "frontend" / "dist"
    index_html = dist_dir / "index.html"
    if os.getenv("SERVE_FRONTEND", "1") != "0" and index_html.exists():
        assets_dir = dist_dir / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found")
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and dist_dir.resolve() in candidate.parents:
                return FileResponse(path=candidate)
            return FileResponse(
                path=index_html,
                headers={"Cache-Control": "no-cache"},
            )

    return app


app = create_app()
