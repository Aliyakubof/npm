# Hackathon Winning Arsenal — Design Specification

**Date:** 2026-12-01  
**Status:** Ready for user approval (builder-checked)  
**Target Workspace:** `c:\Users\user\Desktop\Hackaton`

---

## 1. Intent & Why

The user is preparing to **compete in and win an upcoming hackathon** whose theme, tracks, and judging rubric have not yet been announced.

The workspace already contains a clean technical walking skeleton (**Hackathon Command Core**: FastAPI + SQLite WAL + `google-genai` SDK with SSE streaming & deterministic offline fallback + React 19/TypeScript/Vite/Tailwind v4 + basic `.pptx`/`.pdf` exporters). However, a generic starter skeleton alone does not win hackathons. Winning teams combine three things under severe time pressure:

1. **Speed to domain pivot** — turning an announced challenge into a branded, domain-specific working prototype in under 30 minutes instead of burning 4–6 hours refactoring hardcoded templates.
2. **A stage-proof "wow" live demo** — letting judges see real files (PDFs, CSVs, screenshots) analyzed live with streaming telemetry and 1-click stage presets, with zero risk of Wi-Fi/API failure on stage.
3. **Judge-grade narrative & delivery** — a visually cohesive 10-slide pitch deck auto-populated with live system proof, a 1-URL deployable bundle judges can open immediately, and disciplined execution/pitch playbooks.

This project upgrades the existing walking skeleton into a complete **Hackathon Winning Arsenal** (Variant B) while preserving its clean vertical-slice architecture and reliability guarantees.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **15-Minute Domain Swap:** Change project name, tagline, categories, AI system persona, deterministic signal rules, and 1-click stage demo presets by editing a single validated config file (`config/domain.json`) with zero code refactoring required for initial pivot.
- **Multimodal File & Document Analysis:** Accept real files (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.png`, `.jpg`, `.jpeg`, `.webp`) via drag-and-drop UI and typed backend API, analyzing text/PDF content and image inputs via `google-genai` Interactions API when live and via deterministic fallback when offline.
- **Judge-Grade 10-Slide Pitch Deck & Executive PDF:** Replace the plain 3-slide white deck with a dark-editorial 10-slide widescreen `.pptx` (with varied layouts, KPI callouts, architecture flow shapes, live DB evaluation table, and per-slide speaker notes) driven by `config/pitch.json` + live database diagnostics, plus a clean multi-page Executive PDF report with proper text wrapping.
- **1-Link Deployment & Preflight Readiness:** Provide `.env` initialization, a 1-command `preflight.ps1` readiness verifier, single-port FastAPI static serving of `frontend/dist`, and production `Dockerfile` / `render.yaml` configs.
- **Actionable Winning Playbooks:** Provide concise, battle-tested Uzbek playbooks (with EN/UZ pitch/submission templates) covering idea scoring, 24h/48h execution schedules (solo & 2–4 person teams), 3-minute pitch/demo script, 15 tough judge Q&A responses, and a 15-minute domain-swap checklist.

### Non-Goals
- Multi-user authentication, OAuth, billing, or multi-tenant database sharding (unnecessary overhead before a hackathon theme even requires auth).
- Replacing the core stack (keep Python 3.12 + `uv` + FastAPI + SQLite WAL + `google-genai` + React 19 + TS + Vite + Tailwind v4).
- Building domain-specific business logic for a guessed hackathon theme (keep defaults domain-neutral and swappable).
- Adding heavy external infrastructure (Redis, Kafka, Postgres containers) as required local dependencies.

### Anti-Goals (What Counts as Failure Even If Code Runs)
- **Breaking live-demo offline resilience:** Any feature (especially file upload or pitch generation) crashing or hanging when `GEMINI_API_KEY` is empty or offline.
- **Adding fragile new runtime dependencies:** Requiring extra `pip`/`npm` installs from the network when the existing `.venv` and `node_modules` already have everything needed (`fastapi`, `pydantic`, `pypdf`, `pillow`, `python-pptx`, `reportlab`, `google-genai`, `lucide-react`).
- **Generic AI-slop visuals:** Centered gradient hero cards in the UI, or plain bullet slides / cheesy title underlines / card side-edge stripes in `.pptx`.
- **Weakening quality constraints:** Adding `@ts-ignore`, `any`, bare `except:`, or breaking `<50ms` local non-LLM latency or `X-Process-Time-Ms` headers.

---

## 3. Hard Constraints (from `AGENTS.md` & `CONSTRAINTS.md`)

- **Vertical Slice Architecture:** Organize capabilities end-to-end (`backend/app/features/<slice>/`, `frontend/src/features/<slice>/`) with narrow deep-module interfaces (`schemas.py`, `service.py`, `router.py`).
- **Contract-First & Strict Typing:**
  - TypeScript: `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, zero `any` or `@ts-ignore`.
  - Python: Explicit type annotations on all public functions/endpoints, Pydantic v2 models for all I/O and config schemas, zero bare `except:`.
- **Resilience Guarantee:** Every external LLM call bounded by `AI_TIMEOUT_SECONDS` (`<= 8s`), backed by SHA-256 content-hash cache + deterministic offline fallback (`DEMO_FALLBACK=1`).
- **Observability & Latency:** Preserve `X-Process-Time-Ms` and `X-Request-ID` headers on all HTTP responses; non-LLM local endpoints `< 50ms` under SQLite WAL mode.
- **Zero New Mandatory Dependencies:** Use libraries already installed in `backend/.venv` (`fastapi`, `pydantic`, `pypdf`, `pillow`, `python-pptx`, `reportlab`, `google-genai`, `httpx`, `pytest`, `ruff`) and `frontend/node_modules` (`react`, `lucide-react`, `tailwindcss`, `vite`, `typescript`).
  - Because `python-multipart` is not installed in `.venv`, file upload uses a strict Pydantic v2 JSON contract (`content_base64`) instead of `multipart/form-data`.
- **Verification Gate:** Run `ruff check`, `pytest`, `bun run build`, and structural/content validation of generated `.pptx` and `.pdf` artifacts before claiming completion.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
|---|---|---|---|
| **Variant A — Minimal Hardening** | `.env`, `preflight.ps1`, single-port static mount, `Dockerfile`, and basic playbooks only. | Fast and minimal, but leaves domain-swap, file upload, and slide design to be coded under 48h pressure. | Rejected |
| **Variant B — Full Hackathon Winning Arsenal** | Adds 4 cohesive layers onto the existing vertical-slice core: (1) Domain-Swap Config & Demo Presets, (2) Multimodal File/Document Upload, (3) Designed 10-Slide `.pptx` + Upgraded PDF slice, (4) Preflight, Single-Port Deploy & Winning Playbooks. | Slightly larger footprint, cleanly modularized into vertical slices; cuts pivot time to ~15–30 minutes and delivers judge-ready demo + pitch out of the box. | **Selected by user** |
| **Variant C — Playbooks & Strategy Only** | Strategy docs, pitch template, and Q&A guide without enhancing the codebase. | Good only if abandoning the starter stack; leaves the existing FastAPI + React + Gemini skeleton under-leveraged. | Rejected |

---

## 5. System Design (4 Workstreams)

### Workstream 1: Domain-Swap Engine & Stage Demo Presets

**Purpose:** Decouple branding, domain categories, AI persona, deterministic heuristics, and stage presets from Python/TS source code into a single validated configuration file.

- **Config Location:** `config/domain.json` (override path via env var `HACKATHON_DOMAIN_CONFIG_PATH` for isolated testing or rapid multi-theme switching).
- **Backend Module:** `backend/app/core/domain_config.py`
  - Pydantic v2 schemas:
    - `CategoryConfig`: `id: str`, `label: str`, `description: str`, `playbook: list[str]` (1–5 items)
    - `DemoPreset`: `id: str`, `badge: str` (e.g., `"PASS"`, `"SECURITY"`, `"PERF"`, `"HAZARD"`), `title: str`, `category: str`, `payload: str`
    - `DomainConfig`: `app_name: str`, `tagline: str`, `language: Literal["en", "uz"]`, `system_persona: str`, `positive_signals: list[str]`, `hazard_signals: list[str]`, `categories: list[CategoryConfig]` (min 1), `presets: list[DemoPreset]` (min 1)
  - `get_domain_config() -> DomainConfig`: Loads and validates `config/domain.json` (with safe fallback to built-in defaults matching the existing 4 categories `architecture`, `security`, `performance`, `ai-pipeline` and 4 seed scenarios so backward compatibility is 100% preserved).
  - `reload_domain_config()` / fresh mtime-aware read: Editing `config/domain.json` during a hackathon takes effect immediately on the next request without even restarting the server!
- **Analyzer Schema Integration:**
  - `EvaluationRequest.category` becomes a `str` validated dynamically against the active `DomainConfig.categories` IDs (returning HTTP `422` if an unknown category is submitted).
  - `_build_prompt()`, `_deterministic_analyze()`, and `seed_demo_data()` read `system_persona`, `positive_signals`, `hazard_signals`, category `playbook`, and `presets` from `get_domain_config()`.
- **Full-Stack EN/UZ Language Switch (`DomainConfig.language: "en" | "uz"` — Designer Call):**
  - Default in `config/domain.json` is `"en"` (preserving backward compatibility with existing tests), while changing `"language": "uz"` performs a genuine full-stack switch:
    - **Frontend:** A compact typed `en`/`uz` UI dictionary (`frontend/src/features/analyzer/i18n.ts`) drives static labels, buttons, empty/loading/error states, and verdict badges across `App`, `TelemetryHeader`, `EvaluatorPanel`, and `InspectorPanel`.
    - **Backend AI & Fallback:** `_build_prompt()` appends an explicit output-language instruction when `language == "uz"`, and `_deterministic_analyze()` emits Uzbek or English summary templates accordingly.
    - **Artifacts (`.pptx` / `.pdf`):** `deck_builder.py` and `pdf_builder.py` use a clean `en`/`uz` section-heading table driven by `DomainConfig.language` (with `pitch.json` content overriding narrative text), AND `pdf_builder.py` normalizes Uzbek Unicode modifier apostrophes (`ʻ` U+02BB, `ʼ` U+02BC, `’` U+2019 → WinAnsi-safe `‘` / `'`) before drawing with ReportLab `Helvetica` so zero missing-glyph boxes (`■`) ever render in exported PDFs.
- **API Endpoint:**
  - `GET /api/domain/config` → returns `DomainConfig` (public fields needed by UI: `app_name`, `tagline`, `language`, `categories`, `presets`).
- **Frontend Integration (`frontend/src/features/analyzer/`):**
  - Fetch `/api/domain/config` on initial load alongside `/api/health` and `/api/analyzer/items`.
  - Render dynamic `app_name` and `tagline` in `TelemetryHeader`, dynamic category buttons in `EvaluatorPanel`.
  - Add a compact **Stage Demo Presets Bar** in `EvaluatorPanel`: 1-click chips for each preset in `domain.json` (instant stage demo without typing; includes at least one `PRODUCTION_READY` scenario and one `CRITICAL_RISK` hazard scenario so judges see contrast).
  - Keyboard shortcut: `Ctrl+Enter` inside the form triggers live streaming evaluation.

---

### Workstream 2: Multimodal File & Document Upload Slice

**Purpose:** Allow live stage demonstration of real document and image ingestion (PDF specs, CSV datasets, Markdown/TXT docs, architecture diagrams/screenshots) with full live Gemini + offline fallback resilience.

- **Contract (`backend/app/features/analyzer/schemas.py`):**
  - `FileUploadEvaluationRequest(BaseModel)`:
    - `title: str` (optional override; if omitted/short, defaults cleanly to sanitized filename, min 3 chars after normalization, max 140)
    - `category: str` (validated against active domain categories)
    - `filename: str` (1–200 chars, path-stripped to basename only)
    - `mime_type: Literal["application/pdf", "text/plain", "text/markdown", "text/csv", "application/json", "image/png", "image/jpeg", "image/webp"]`
    - `content_base64: str` (validated standard base64; decoded size `1 .. 5_242_880` bytes = max 5 MB)
    - `notes: str = Field(default="", max_length=2000)` (optional user instruction/context)
- **Deep Parser Module (`backend/app/features/analyzer/file_parser.py`):**
  - `ParsedUpload` dataclass: `safe_filename: str`, `mime_type: str`, `size_bytes: int`, `sha256_prefix: str`, `extracted_text: str`, `is_image: bool`, `image_meta: dict[str, int | str] | None`, `image_base64: str | None`.
  - Strict validation rules:
    - Sanitize filename (`Path(filename).name`, reject empty).
    - Decode base64 strictly (`validate=True`); enforce `<= 5 MB` raw limit.
    - **Text / Markdown / CSV / JSON:** Decode UTF-8 (`errors="replace"`), truncate text to `7_200` chars with a concise metadata header (`[FILE: report.csv | 12.4 KB | 48 lines]`).
    - **PDF:** Parse with `pypdf.PdfReader(BytesIO(raw))`; if encrypted or unreadable raise a typed `FileParseError` mapped to HTTP `400`; extract text across up to 20 pages, capped at `7_200` chars with `[PDF: name | N pages]`.
    - **Images (PNG/JPEG/WEBP):** Verify via `PIL.Image.open(BytesIO(raw))` (`verify()` + reopen for metadata); extract `width`, `height`, `format`, `mode`; raise `FileParseError` (HTTP `400`) on corrupt/non-image payloads; retain `content_base64` for Gemini live multimodal call and build a descriptive text summary for persistence & offline deterministic fallback.
- **API & Resilience Integration (`backend/app/features/analyzer/`):**
  - Endpoint: `POST /api/analyzer/upload` → returns standard `EvaluationRecord` (persisted in SQLite `evaluations`, visible in Ledger, Inspector, Pitch Deck, and PDF Report).
  - Cache key: `f"file:{parsed.sha256_prefix}:{req.notes}"` routed through `DeterministicResilienceEngine`.
  - Live Gemini path:
    - For text/PDF: sends `_build_prompt(...)` with extracted text to `client.interactions.create(...)` with structured JSON `response_format`.
    - For images: sends multimodal `input` content list (text prompt + base64 image block matching the installed `google-genai 3.6.1` Interactions API schema, verified against SDK types during implementation) with structured JSON `response_format` and `AI_TIMEOUT_SECONDS` timeout.
  - Offline / fallback path: analyzes extracted text + notes + image metadata via `_deterministic_analyze(...)`, ensuring zero crashes offline.
- **Frontend Integration (`frontend/src/features/analyzer/`):**
  - Add a compact **File Dropzone & Picker** inside `EvaluatorPanel` (supporting drag-and-drop and click-to-browse for `.pdf,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp`).
  - Client-side guard: enforce 5 MB limit and MIME/extension check before reading via `FileReader`, surfacing clear inline error messages.
  - When a file is attached, show a file badge (`filename`, size, remove button) and allow evaluating via `POST /api/analyzer/upload` (dedicated "ANALYZE FILE" action or seamless form submit when a file is attached).

---

### Workstream 3: 10-Slide Winning Pitch Deck (`.pptx`) & Executive PDF Slice

**Purpose:** Upgrade artifact generation from a toy 3-slide dump into a dedicated vertical slice (`backend/app/features/artifacts/`) producing a presentation ready to project directly in front of hackathon judges.

- **Vertical Slice Structure:** `backend/app/features/artifacts/`
  - `schemas.py` — `PitchConfig`, `PitchMetric`, `ComparisonRow`, `RoadmapPhase`, `TeamMember`, `PitchDeckResponse`, `PdfReportResponse`.
  - `config_store.py` — loads/saves `config/pitch.json` (overridable via `HACKATHON_PITCH_CONFIG_PATH`), with sensible defaults synced with `domain.json`.
  - `deck_builder.py` — 10-slide dark-editorial `python-pptx` generator.
  - `pdf_builder.py` — clean multi-section `reportlab` PDF report generator with proper line wrapping (`textwrap`) and pagination verified by `pypdf`.
  - `router.py` — exposes:
    - Backward-compatible routes: `POST /api/system/pitch-deck`, `POST /api/system/report-pdf`, `GET /api/system/artifacts/{artifact_name}`
    - New config routes: `GET /api/artifacts/pitch-config`, `PUT /api/artifacts/pitch-config` (validated by Pydantic v2; allows live pitch copy updates via API or direct editing of `config/pitch.json`).
  - **Public-Demo Write Guard (Designer Call):** Optional environment variable `ADMIN_API_KEY` (empty by default in local dev so all local buttons and tests work with zero friction). Whenever `ADMIN_API_KEY` is non-empty (recommended on public Render/tunnel deployments), `PUT /api/artifacts/pitch-config` and `POST /api/system/seed` require a matching `X-Admin-Key` header (constant-time `hmac.compare_digest`, returning `403 Forbidden` if missing or invalid). `SystemDiagnostics` exposes `admin_protected: bool` so the UI clearly reflects read-only reset protection in public demos.
- **10-Slide Widescreen (`13.333"` × `7.5"`) Visual & Narrative Blueprint:**
  - **Palette:** Deep Slate canvas (`0F172A`), Elevated Surface cards (`1E293B`), Subtle Card Border (`334155`), Primary Ink (`F8FAFC`), Secondary Ink (`CBD5E1`), Muted Label (`94A3B8`), Primary Accent (`10B981` emerald — configurable in `pitch.json`), Secondary Accent (`38BDF8` sky), Warning Accent (`F59E0B` amber).
  - **Typography & Craft Rules:** Safe Office fonts (`Calibri` / `Cambria`), 36–40pt bold slide titles aligned consistently at `x=0.6"`, `y=0.45"`, 14–16pt left-aligned body text, `>= 0.5"` margins, zero underlines under titles, zero decorative accent stripes along card edges, rounded card containers (`ROUNDED_RECTANGLE`), slide numbers in bottom-right footer, and **tailored speaker notes embedded on every single slide**.
  - **Slide-by-Slide Varied Layouts:**
    1. **Cover / Hook:** Full dark canvas, event pill badge, 44pt title, crisp one-liner, team name & core stack pills.
    2. **The Problem:** 3 elevated stat-callout cards (48pt numbers + concise labels) above a 2-line problem statement.
    3. **Why Now / Market Gap:** 2-column split comparing legacy pain vs current inflection point.
    4. **Our Solution:** 3 numbered circular-badge pillar cards explaining how the product solves the root cause.
    5. **Live Demo Proof (Auto-Populated):** Styled live-data table/cards pulling the top 4 persisted SQLite evaluations (title, category, verdict badge, risk score, latency ms, source mode).
    6. **System Architecture & AI Resilience:** 4-stage visual pipeline diagram (shape nodes + directional connector arrows: React 19 UI → FastAPI Async → Gemini 4 + Circuit Breaker/Cache → SQLite WAL + Export Engine).
    7. **Live Runtime Telemetry (Auto-Populated):** 3 large KPI callouts pulled from `/api/health` (`avg_latency_ms`, `total_evaluations`, `SQLite WAL + Fallback`) + reliability guarantee summary.
    8. **Unfair Advantage:** Clean 2-column comparison grid ("Typical Hackathon Demo" vs "Our System").
    9. **Execution Roadmap:** 3-stage horizontal timeline cards (`48h MVP` → `Month 3` → `Year 1`) with milestones.
    10. **Team & Call to Action:** Team member role cards + live demo URL / GitHub link + closing hook.

---

### Workstream 4: Environment, Preflight, 1-Link Deployment & Winning Playbooks

**Purpose:** Eliminate stage-day technical surprises, enable 2-minute public URL sharing, and give the participant/team a repeatable playbook to win.

1. **Environment & Preflight (`preflight.ps1` + `.env`):**
   - Create `.env` from `.env.example` (only if `.env` does not already exist) so `DEMO_FALLBACK=1` works immediately out of the box.
   - `preflight.ps1` (root directory): PowerShell readiness checklist script that verifies:
     - Toolchain presence (`uv`, `bun`, `node`, `python`, plus advisory check for `git`/`docker`)
     - `.env` presence & whether `GEMINI_API_KEY` is configured (`LIVE+FALLBACK` vs `OFFLINE DETERMINISTIC`)
     - Config validity (`config/domain.json`, `config/pitch.json`)
     - Backend lint (`uv run ruff check app tests`) & tests (`uv run pytest -v`)
     - Frontend typecheck & production build (`bun run build`)
     - Sample `.pptx` (10 slides) and `.pdf` generation sanity check
     - Prints a crisp `PASS / WARN / FAIL` summary table and exits non-zero on any `FAIL`.
2. **1-Link Production Bundle & Deploy Config:**
   - Update `backend/app/main.py`: if `frontend/dist/index.html` exists (controllable via `SERVE_FRONTEND=1`, default auto-enabled when `frontend/dist` is built), mount `/assets` from `frontend/dist/assets` and serve `frontend/dist/index.html` as SPA fallback for non-`/api` GET paths. This lets a single `uvicorn` process serve both frontend & API on port `8000` — ideal for Cloudflare Quick Tunnel (`cloudflared tunnel --url http://127.0.0.1:8000`), Docker, Render, or Railway.
   - Add `Dockerfile` (multi-stage: Bun builder stage + Python 3.12-slim / `uv` runtime stage listening on `$PORT` / `8000`), `.dockerignore`, and `render.yaml` targeting **Render `plan: free`** (ephemeral filesystem, zero billing required; relies on repo-committed `config/domain.json` + `config/pitch.json` and automatic startup seeding in `<500ms`, sets `ADMIN_API_KEY` via `generateValue: true` so public visitors cannot overwrite pitch config or wipe data, and includes a commented `disk:` snippet for teams that upgrade to `plan: starter`).
   - Update `README.md` with clear quick-start, preflight, 15-minute domain-swap, and 1-link deploy instructions.
3. **Hackathon Winning Playbook Suite (`docs/hackathon/` — written in Uzbek with EN/UZ templates):**
   - `docs/hackathon/01-idea-scoring-matrix.md`: Weighted 100-point rubric (Muammo og‘rigi, Innovatsiya, Texnik chuqurlik, 24–48 soatda bajarilish imkoniyati, Sahna "Wow" demo effekti), 15-minute scoring workshop, MVP Scope-Lock checklist, and common losing traps to avoid.
   - `docs/hackathon/02-war-room-timeline.md`: Hour-by-hour execution plans for both **24-hour** and **48-hour** hackathons, covering **Solo** and **2–4 person Team** role splits, mandatory Feature Freeze at T-4h, and Pitch Rehearsal checkpoints.
   - `docs/hackathon/03-pitch-and-demo-script.md`: Second-by-second **3-Minute Winning Pitch & Live Demo Script**, **15 toughest judge Q&A questions with crisp response frameworks**, and a **Murphy's Law Live Demo Survival Checklist** (offline fallback, backup video, preset order, zoom/font check).
   - `docs/hackathon/04-submission-and-swap-guide.md`: Step-by-step **15-Minute Domain-Swap Guide** (editing `config/domain.json` + `config/pitch.json` + verifying with `preflight.ps1`), ready-to-copy **GitHub Submission README Template** (EN/UZ), **2-Minute Demo Video Script**, and **2-Minute Public URL Deploy Guide**.

---

## 6. Decisions Made (User vs Designer Proposals)

| Topic | Decision | Source |
|---|---|---|
| Overall scope | **Variant B — Full Hackathon Winning Arsenal** | User decision |
| Theme / domain | Theme not yet announced; keep default domain neutral & swappable in 15 min | User context |
| Core tech stack | Keep existing FastAPI + SQLite WAL + `google-genai` + React 19 + TS + Vite + Tailwind v4 | Existing repo + `AGENTS.md` |
| File upload transport | Typed Pydantic v2 JSON (`content_base64`, max 5 MB) — zero new pip deps needed | Designer call (avoids missing `python-multipart` offline risk) |
| Playbook & UI/Pitch language | Playbooks in **Uzbek**; genuine full-stack `en`/`uz` switch via `config/domain.json` (default `"en"` for test compat, 1-line switch to `"uz"` with WinAnsi-safe Uzbek apostrophe normalization in PDFs) | Designer call (builder-checked; adjustable by user) |
| Public deployment safety | Optional `ADMIN_API_KEY` env guard (`X-Admin-Key` header) protecting `PUT /api/artifacts/pitch-config` and `POST /api/system/seed` when deployed publicly; open locally when unset | Designer call (builder-checked; prevents public demo vandalism) |
| Cloud deploy tier (`render.yaml`) | Targets Render **`plan: free`** (ephemeral disk, zero billing, auto-seeded from repo `config/*.json`), with commented persistent `disk:` block for paid upgrades | Designer call (builder-checked; adjustable by user) |
| Team size support | Cover both **Solo** and **2–4 person team** workflows in playbooks | Designer call (adjustable by user) |
| Pitch deck structure & visual style | 10-slide widescreen dark-editorial `.pptx` via `python-pptx` with speaker notes and live DB data | Designer call (grounded in `pptx` craft rules) |

---

## 7. What's Left to the Builder

The builder is free to decide the following low-level implementation details within the constraints above:
- Exact visual styling, layout proportions, and icon choices for the **Stage Demo Presets Bar** and **File Upload Dropzone** inside `EvaluatorPanel.tsx` (following `AGENTS.md` high-contrast editorial dark UI standards).
- Exact internal helper decomposition inside `deck_builder.py` and `pdf_builder.py`, plus micro-adjustments to slide coordinates/font sizes after inspecting generated slides via `slide_text.py` / validation.
- Exact Pillow metadata summary formatting for offline image fallback evaluations.
- Whether `PUT /api/artifacts/pitch-config` also gets a lightweight UI editor drawer or remains API + `config/pitch.json` driven (keeping UI uncluttered is preferred unless an inline quick-edit modal adds clear stage value).
- How `test_api.py` and new unit/integration tests are organized across `backend/tests/` (note: existing `test_http_pipeline_streaming_and_artifacts` must be updated for the new `slide_count == 10` expectation while keeping all existing API assertions intact).
