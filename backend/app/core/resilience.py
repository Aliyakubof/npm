from __future__ import annotations

import hashlib
import json
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any, ClassVar

import httpx
from google.genai.errors import APIError
from pydantic import ValidationError

try:
    import httpx2  # type: ignore[import-not-found]

    _HTTPX2_ERRORS: tuple[type[Exception], ...] = (httpx2.HTTPError,)
except ImportError:
    _HTTPX2_ERRORS = ()

try:
    from google.genai._gaos.lib.compat_errors import APIError as _InteractionsAPIError

    _INTERACTIONS_ERRORS: tuple[type[Exception], ...] = (_InteractionsAPIError,)
except ImportError:
    _INTERACTIONS_ERRORS = ()

RECOVERABLE_LLM_ERRORS: tuple[type[Exception], ...] = (
    APIError,
    *_INTERACTIONS_ERRORS,
    httpx.HTTPError,
    *_HTTPX2_ERRORS,
    ValidationError,
    TimeoutError,
    ValueError,
    RuntimeError,
    OSError,
)

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("hackathon.resilience")


class DeterministicResilienceEngine:
    """Guarantees zero demo failures via content-hash cache and deterministic fallback."""

    _MEM_CACHE: ClassVar[dict[str, tuple[int, dict[str, Any]]]] = {}

    def __init__(self, cache_path: Path | None = None) -> None:
        self._settings = get_settings()
        self._cache_path = cache_path or self._settings.cache_path

    def _read_cache(self) -> dict[str, Any]:
        if not self._cache_path.exists():
            return {}
        cache_key = str(self._cache_path.resolve())
        try:
            mtime_ns = self._cache_path.stat().st_mtime_ns
            cached_entry = self._MEM_CACHE.get(cache_key)
            if cached_entry is not None and cached_entry[0] == mtime_ns:
                return dict(cached_entry[1])
            data = json.loads(self._cache_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                self._MEM_CACHE[cache_key] = (mtime_ns, data)
                return dict(data)
            return {}
        except (OSError, json.JSONDecodeError) as exc:
            logger.warning("Failed to read AI cache file", extra={"extra_fields": {"error": str(exc)}})
            return {}

    def _write_cache(self, cache: dict[str, Any]) -> None:
        self._cache_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self._cache_path.with_suffix(".tmp")
        tmp_path.write_text(
            json.dumps(cache, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        tmp_path.replace(self._cache_path)
        cache_key = str(self._cache_path.resolve())
        try:
            mtime_ns = self._cache_path.stat().st_mtime_ns
            self._MEM_CACHE[cache_key] = (mtime_ns, dict(cache))
        except OSError:
            pass

    @staticmethod
    def compute_key(namespace: str, payload: str) -> str:
        digest = hashlib.sha256(f"{namespace}:{payload}".encode()).hexdigest()[:16]
        return f"{namespace}:{digest}"

    def store_cache(self, namespace: str, payload: str, value: dict[str, Any]) -> None:
        cache_key = self.compute_key(namespace, payload)
        cache = self._read_cache()
        cache[cache_key] = value
        self._write_cache(cache)

    def execute_with_fallback(
        self,
        namespace: str,
        payload: str,
        live_fn: Callable[[], dict[str, Any]] | None,
        fallback_fn: Callable[[], dict[str, Any]],
    ) -> tuple[dict[str, Any], str, float]:
        """Run live LLM call with explicit error handling, local cache, and fallback."""
        start = time.perf_counter()
        cache_key = self.compute_key(namespace, payload)
        cache = self._read_cache()

        if live_fn is not None and self._settings.gemini_api_key:
            try:
                result = live_fn()
                elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
                cache[cache_key] = result
                self._write_cache(cache)
                return result, "live-api", elapsed_ms
            except RECOVERABLE_LLM_ERRORS as exc:
                logger.warning(
                    "Live LLM invocation failed; switching to cache/fallback",
                    extra={"extra_fields": {"namespace": namespace, "error": str(exc)}},
                )
                if not self._settings.demo_fallback:
                    raise

        if cache_key in cache:
            elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
            return cache[cache_key], "local-cache", elapsed_ms

        result = fallback_fn()
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
        cache[cache_key] = result
        self._write_cache(cache)
        return result, "deterministic-fallback", elapsed_ms
