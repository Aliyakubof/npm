from __future__ import annotations

import os
from collections.abc import Iterator

import pytest

# Ensure required auth credentials exist before test modules import app.main
os.environ.setdefault("ADMIN_USERNAME", "admin")
os.environ.setdefault("ADMIN_PASSWORD", "test-admin-secret-2026")


@pytest.fixture(autouse=True)
def _default_test_admin_env(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Provide non-default test admin credentials unless a test overrides them."""
    if not os.getenv("ADMIN_USERNAME"):
        monkeypatch.setenv("ADMIN_USERNAME", "admin")
    if not os.getenv("ADMIN_PASSWORD"):
        monkeypatch.setenv("ADMIN_PASSWORD", "test-admin-secret-2026")
    yield
