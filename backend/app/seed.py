from __future__ import annotations

import time

from app.core.db import init_db
from app.features.analyzer.service import get_diagnostics, seed_demo_data


def main() -> None:
    """Initialize SQLite WAL schema and deterministically seed demo scenarios."""
    start = time.perf_counter()
    init_db()
    records = seed_demo_data(reset=True)
    diag = get_diagnostics()
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    print(
        f"Seeded {len(records)} records in {elapsed_ms}ms "
        f"(DB={diag.db_mode}, Model={diag.gemini_model}, Fallback={diag.deterministic_fallback_enabled})"
    )


if __name__ == "__main__":
    main()
