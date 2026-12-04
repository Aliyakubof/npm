# CONSTRAINTS.md — Hackathon Quality & Reliability Contract

These constraints are enforced across all agent turns. Never weaken thresholds, silence checks, or delete assertions to get to green.

## 1. Type & Static Safety
- **TypeScript**: `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`. Zero `@ts-ignore`, `@ts-expect-error`, or untyped `any`.
- **Python**: All public functions, FastAPI endpoints, and domain models require explicit type annotations and Pydantic v2 schemas. Zero bare `except:` or silent exception swallowing.

## 2. Live-Demo Resilience (Hackathon Survival Rules)
- **Deterministic Fallback Guarantee**: Every external integration (LLM API, third-party webhook, remote fetch) MUST go through the resilience wrapper with:
  1. Explicit timeout (`<= 8s` for live interactive paths).
  2. Local response cache + deterministic seed fallback so the application remains 100% functional offline or under API rate-limiting.
- **One-Command Seed & Reset**: `POST /api/system/seed` (and `python -m app.seed`) must deterministically populate realistic domain data in `< 500ms`.

## 3. Performance & Verification Bar
- **Local API Latency**: Non-LLM endpoints must respond in `< 50ms` locally (SQLite WAL mode enabled, no N+1 queries).
- **Evidence Before Completion**: Before claiming any feature is complete, run backend pytest verification and frontend TypeScript/Vite build verification and confirm zero errors.
