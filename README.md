# Hackathon Command Core — Senior Walking Skeleton

Ready-to-run vertical slice architecture for a 24–48h hackathon:
- **Backend (`backend/`)**: Python 3.12 + FastAPI + Pydantic v2 + SQLite WAL (`<50ms` local reads/writes) + **`google-genai` SDK** (Interactions API, structured outputs, SSE streaming) + **Deterministic AI Fallback & Content-Hash Cache** + **Automated `.pptx` Pitch Deck & `.pdf` Report Exporter**.
- **Frontend (`frontend/`)**: React 19 + TypeScript (Strict) + Vite + Tailwind CSS v4 organized as vertical slices (`frontend/src/features/analyzer/`).
- **Rules & Quality Contract**: [AGENTS.md](./AGENTS.md) and [CONSTRAINTS.md](./CONSTRAINTS.md).

## Quick Commands

### 0. Environment Setup
```powershell
Copy-Item .env.example .env
```

### 1. One-Command Dev Launcher (Backend + Frontend)
```powershell
.\dev.ps1
```

### 2. CLI Seed, Lint & Verification
```powershell
cd backend
uv run python -m app.seed
uv run ruff check app tests
uv run pytest -v

cd ..\frontend
bun run build
```
