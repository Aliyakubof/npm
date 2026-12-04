# Real-Data Platform, Manager Auth + Telegram OTP, Performance & Cloudflare Tunnel Design

**Date:** 2026-12-04  
**Status:** Approved (Option A + 100% Real Data + TryCloudflare Quick Tunnel)

## Intent & Why
Turn Tekstil Yordamchi from an unauthenticated hackathon demo with simulated Namangan sample orders into a production-ready real-factory server hosted on the user's laptop behind a Cloudflare Tunnel (`trycloudflare.com`). Every non-real seed/preset/fallback number is removed so managers work exclusively with live factory orders, real workers, real partners, and real Telegram floor reports.

## Goals & Non-Goals
- **Goals:**
  1. **Zero fake data:** Remove all hardcoded sample orders (`NMN-2401..2408`), sample skills, sample subcontractors, sample presets, offline fake fallback counts (`380/310`), hardcoded December calendar dates, and demo-reset controls.
  2. **Full real-data CRUD:** Add create/update/delete for orders, factory/cashflow settings, skills, and partner workshops directly in the web platform.
  3. **Manager Authentication + Telegram Bot Security (Option A):** Protect all operational routes with `HttpOnly` session cookies (`ADMIN_USERNAME` + `ADMIN_PASSWORD` from `.env`, hashed with PBKDF2-HMAC-SHA256) and 6-digit single-use Telegram login codes (`/kirish`) restricted strictly to manager chats verified via one-time link tokens (`/boglash` / `/start link_<token>`).
  4. **Eliminate lag & accelerate responsiveness:** Fix the 4-second `HomeView` simulation refetch storm, add `ETag` / `304 Not Modified` dashboard sync, move Telegram alert delivery off the request path into FastAPI `BackgroundTasks`, read dashboard snapshots over a single SQLite connection, cache `ai_cache.json` in memory by `mtime_ns`, and enable `GZipMiddleware` + immutable `/assets` caching.
  5. **Laptop Server + Cloudflare Online Link:** Install `cloudflared` and provide `serve.ps1` running a 1-port production FastAPI server (`frontend/dist` + `/api/*`) with automatic Quick Tunnel URL discovery and Telegram broadcast to bound managers.
- **Non-Goals:** Multi-tenant SaaS signup, paid Cloudflare Named Tunnel DNS setup, or external cloud database migration (SQLite WAL remains primary).

## Constraints
- Preserve `AGENTS.md` and `CONSTRAINTS.md`: vertical slice boundaries (`backend/app/features/auth`, `backend/app/features/textile`), strict TypeScript & Python typing, `< 50ms` local non-LLM reads, and `DEMO_FALLBACK=1` LLM resilience (using only real parsed values, zero fabricated numbers).
- Preserve all existing comments/docstrings unrelated to changed behavior, and never commit `.env` or secrets.
