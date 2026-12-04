from __future__ import annotations

import time

from app.core.db import init_db
from app.features.analyzer.service import get_diagnostics, seed_demo_data
from app.features.textile.repository import seed_textile_data
from app.features.textile.service import get_dashboard


def main() -> None:
    """Initialize SQLite WAL schema and deterministically seed demo scenarios."""
    start = time.perf_counter()
    init_db()
    records = seed_demo_data(reset=True)
    seed_textile_data(reset=True)
    dash = get_dashboard()
    diag = get_diagnostics()
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    print(
        f"Seeded {len(records)} analyzer + {len(dash.orders)} textile orders in {elapsed_ms}ms "
        f"(DB={diag.db_mode}, Model={diag.gemini_model}, Fallback={diag.deterministic_fallback_enabled}, "
        f"MoneyAtRisk=${dash.kpi.total_money_at_risk_usd:,.0f})"
    )


if __name__ == "__main__":
    main()
