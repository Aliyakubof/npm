from __future__ import annotations

import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.db import init_db
from app.core.logging import get_logger, request_id_var
from app.features.analyzer.router import router as analyzer_router
from app.features.analyzer.service import list_evaluations, seed_demo_data
from app.features.textile.repository import seed_textile_data
from app.features.textile.router import router as textile_router

logger = get_logger("hackathon.http")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    if not list_evaluations(limit=1):
        seed_demo_data(reset=False)
    seed_textile_data(reset=False)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Process-Time-Ms", "X-Request-ID"],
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

    app.include_router(analyzer_router)
    app.include_router(textile_router)
    return app


app = create_app()
