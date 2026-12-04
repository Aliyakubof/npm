# AGENTS.md — Hackathon Engineering Rules & Architecture

## 1. Core Stack & Runtime
- **Backend**: Python 3.12+ (`uv` managed), FastAPI (async-first), Pydantic v2 (strict validation), SQLite (WAL mode with async/sync repository boundary, zero-friction swap to PostgreSQL).
- **AI / LLM Layer**: Google GenAI SDK (`google-genai`) with structured outputs, streaming support, and a mandatory **Deterministic Fallback / Replay Layer** (`DEMO_FALLBACK=1`) so live demos never fail under network/quota degradation.
- **Frontend**: React 19 + TypeScript (strict mode), Vite, Tailwind CSS, Lucide icons.
- **Automation & Pitch Artifacts**: Python `python-pptx` and `pypdf`/`reportlab` pre-installed in backend `.venv` for automated pitch-deck (`.pptx`) and report (`.pdf`) generation.

## 2. Architectural Principles
- **Vertical Slice Architecture**: Organize features end-to-end by capability (`backend/app/features/<slice>/` and `frontend/src/features/<slice>/`) rather than deep horizontal layers. Every slice must be independently testable and demoable.
- **Deep Modules**: Expose narrow, explicit interfaces (`schemas.py`, `service.py`, `router.py`) that hide implementation complexity, retry logic, and caching internals.
- **Contract-First Integration**: Define request/response schemas and TypeScript contracts before implementing UI or handler internals.
- **Observability by Default**: Every API response includes an `X-Process-Time-Ms` header and structured request correlation logging.
- **Zero Junior Boilerplate**: Do not suggest PaaS/BaaS lock-in wrappers or tutorial patterns. Write production-grade, idiomatic, minimal code.

## 3. UI / UX Standards
- **No Generic AI Templates**: Avoid cliché centered gradient hero cards. Use high-contrast editorial typography, dense information hierarchy, keyboard-friendly navigation, and real runtime telemetry indicators.
- **Composition Over Boolean Props**: Build compound components with explicit state variants (`loading`, `streaming`, `fallback`, `error`, `ready`).
