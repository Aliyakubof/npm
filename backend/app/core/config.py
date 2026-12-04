from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent
DEFAULT_DATA_DIR = BACKEND_DIR / "data"

load_dotenv(REPO_ROOT / ".env", override=False)
load_dotenv(BACKEND_DIR / ".env", override=False)


@dataclass(frozen=True)
class Settings:
    """Runtime settings resolved from environment variables and .env files."""

    app_name: str = "Hackathon Command Core"
    version: str = "1.0.0"
    db_path: Path = DEFAULT_DATA_DIR / "hackathon.db"
    cache_path: Path = DEFAULT_DATA_DIR / "ai_cache.json"
    artifacts_dir: Path = DEFAULT_DATA_DIR / "artifacts"
    gemini_api_key: str = ""
    gemini_use_vertexai: bool = False
    gemini_model: str = "gemini-4-hydrogen"
    demo_fallback: bool = True
    ai_timeout_seconds: float = 6.0


def get_settings() -> Settings:
    """Resolve current settings dynamically so env overrides in tests take effect."""
    db_path = Path(os.getenv("HACKATHON_DB_PATH", str(DEFAULT_DATA_DIR / "hackathon.db")))
    cache_path = Path(os.getenv("HACKATHON_CACHE_PATH", str(DEFAULT_DATA_DIR / "ai_cache.json")))
    artifacts_dir = Path(
        os.getenv("HACKATHON_ARTIFACTS_DIR", str(DEFAULT_DATA_DIR / "artifacts"))
    )

    db_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    vertex_env = os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").strip().lower()
    use_vertexai = (
        vertex_env in {"1", "true", "yes"}
        if vertex_env
        else api_key.startswith("AQ.")
    )

    return Settings(
        db_path=db_path,
        cache_path=cache_path,
        artifacts_dir=artifacts_dir,
        gemini_api_key=api_key,
        gemini_use_vertexai=use_vertexai,
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen",
        demo_fallback=os.getenv("DEMO_FALLBACK", "1") == "1",
        ai_timeout_seconds=float(os.getenv("AI_TIMEOUT_SECONDS", "6.0")),
    )
