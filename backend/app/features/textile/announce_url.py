from __future__ import annotations

import sys

from app.core.db import init_db
from app.features.textile.repository import ensure_textile_defaults, set_public_url
from app.features.textile.telegram_bridge import notify_managers_public_url


def main() -> None:
    if len(sys.argv) < 2 or not sys.argv[1].strip():
        raise SystemExit("Usage: python -m app.features.textile.announce_url <public_url>")
    url = sys.argv[1].strip()
    init_db()
    ensure_textile_defaults()
    set_public_url(url)
    sent = notify_managers_public_url(url)
    print(f"Saved public URL {url} and notified {sent} manager chat(s).")


if __name__ == "__main__":
    main()
