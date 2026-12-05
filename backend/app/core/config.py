from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import dotenv_values, load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent
DEFAULT_DATA_DIR = BACKEND_DIR / "data"

load_dotenv(REPO_ROOT / ".env", override=False)
load_dotenv(BACKEND_DIR / ".env", override=False)

TELEGRAM_JOB_CHANNEL: str = "@orifjanovv700"
DEFAULT_PUBLIC_APP_URL: str = "http://localhost:5173"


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
    admin_username: str = "admin"
    admin_password: str = "admin123"
    admin_display_name: str = "Rahbar"
    telegram_bot_token: str = ""
    telegram_job_channel: str = TELEGRAM_JOB_CHANNEL
    public_app_url: str = DEFAULT_PUBLIC_APP_URL

    @property
    def TELEGRAM_JOB_CHANNEL(self) -> str:
        return self.telegram_job_channel

    @property
    def PUBLIC_APP_URL(self) -> str:
        return self.public_app_url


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
    use_vertexai = vertex_env in {"1", "true", "yes"}

    default_admin_user = "" if "PYTEST_CURRENT_TEST" in os.environ else "admin"
    default_admin_pass = "" if "PYTEST_CURRENT_TEST" in os.environ else "admin123"

    admin_username = os.getenv("ADMIN_USERNAME", "").strip()
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()
    admin_display_name = os.getenv("ADMIN_DISPLAY_NAME", "Rahbar").strip() or "Rahbar"
    telegram_bot_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    telegram_job_channel = (
        os.getenv("TELEGRAM_JOB_CHANNEL", TELEGRAM_JOB_CHANNEL).strip() or TELEGRAM_JOB_CHANNEL
    )
    public_app_url = (
        os.getenv("PUBLIC_APP_URL", DEFAULT_PUBLIC_APP_URL).strip().rstrip("/")
        or DEFAULT_PUBLIC_APP_URL
    )

    if "PYTEST_CURRENT_TEST" not in os.environ:
        dotenv_map: dict[str, str] = {}
        for env_file in (REPO_ROOT / ".env", BACKEND_DIR / ".env"):
            if env_file.is_file():
                for key, val in dotenv_values(env_file).items():
                    if val is not None and (val.strip() != "" or key not in dotenv_map):
                        dotenv_map[key] = val
        admin_username = dotenv_map.get("ADMIN_USERNAME", admin_username).strip()
        admin_password = dotenv_map.get("ADMIN_PASSWORD", admin_password).strip()
        admin_display_name = (
            dotenv_map.get("ADMIN_DISPLAY_NAME", admin_display_name).strip() or "Rahbar"
        )
        telegram_bot_token = dotenv_map.get("TELEGRAM_BOT_TOKEN", telegram_bot_token).strip()
        telegram_job_channel = (
            dotenv_map.get("TELEGRAM_JOB_CHANNEL", telegram_job_channel).strip()
            or TELEGRAM_JOB_CHANNEL
        )
        public_app_url = (
            dotenv_map.get("PUBLIC_APP_URL", public_app_url).strip().rstrip("/")
            or DEFAULT_PUBLIC_APP_URL
        )
        # Keep os.environ aligned when backend/.env fills a previously empty root .env variable
        if telegram_bot_token and not os.getenv("TELEGRAM_BOT_TOKEN", "").strip():
            os.environ["TELEGRAM_BOT_TOKEN"] = telegram_bot_token
        if telegram_job_channel and not os.getenv("TELEGRAM_JOB_CHANNEL", "").strip():
            os.environ["TELEGRAM_JOB_CHANNEL"] = telegram_job_channel

    admin_username = admin_username or default_admin_user
    admin_password = admin_password or default_admin_pass

    return Settings(
        db_path=db_path,
        cache_path=cache_path,
        artifacts_dir=artifacts_dir,
        gemini_api_key=api_key,
        gemini_use_vertexai=use_vertexai,
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen",
        demo_fallback=os.getenv("DEMO_FALLBACK", "1") == "1",
        ai_timeout_seconds=float(os.getenv("AI_TIMEOUT_SECONDS", "6.0")),
        admin_username=admin_username,
        admin_password=admin_password,
        admin_display_name=admin_display_name,
        telegram_bot_token=telegram_bot_token,
        telegram_job_channel=telegram_job_channel,
        public_app_url=public_app_url,
    )
