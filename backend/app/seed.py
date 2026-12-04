from __future__ import annotations

import time

from app.core.db import init_db
from app.features.auth.repository import ensure_env_admin_user
from app.features.textile.repository import ensure_textile_defaults
from app.features.textile.service import get_dashboard


def main() -> None:
    """Initialize SQLite WAL schema, real factory defaults, and env admin account."""
    start = time.perf_counter()
    init_db()
    ensure_textile_defaults()
    admin = ensure_env_admin_user()
    dash = get_dashboard()
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    admin_state = admin.username if admin is not None else "unset"
    print(
        f"Initialized {dash.factory_name} in {elapsed_ms}ms "
        f"(DB={dash.runtime.db_mode}, Orders={len(dash.orders)}, Admin={admin_state})"
    )


if __name__ == "__main__":
    main()
