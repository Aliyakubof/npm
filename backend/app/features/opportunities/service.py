from __future__ import annotations

import html
import io
import json
import textwrap
from typing import Any
from urllib.parse import quote, urlparse

import httpx
from google import genai
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from app.core.config import get_settings
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.resilience import DeterministicResilienceEngine
from app.features.opportunities.data import (
    DEFAULT_FACTORY_PHONE,
    DEFAULT_FACTORY_REGION,
    DEFAULT_FACTORY_SPECIALIZATION,
    DEFAULT_SKILL_PENALTY_PCT,
    OFFICIAL_GRANTS,
    PQ407_GRANT_ID,
    PRODUCT_NAME_EN_MAP,
    SKILL_LABELS,
    SKILL_PENALTY_PCT,
    TELEGRAM_CHANNEL_HANDLE,
    TELEGRAM_CHANNEL_URL,
    build_fallback_grant_draft,
    build_fallback_job_post,
)
from app.features.opportunities.schemas import (
    AgentPlanResponse,
    AgentRunRequest,
    AgentRunResponse,
    AgentStepLog,
    BuyerBriefResponse,
    CandidateApplyRequest,
    CandidateRecord,
    CandidatesListResponse,
    CandidateStatusUpdateResponse,
    FactoryProfile,
    FactoryProfileUpdate,
    GrantDraftRequest,
    GrantDraftResponse,
    GrantsResponse,
    JobPostRequest,
    JobPostResponse,
    LangCode,
    LocalizedText,
    ShowcaseLineItem,
    SkillGapItem,
    SkillsGapResponse,
    UpdateCandidateStatusRequest,
)
from app.features.textile.artifacts import _norm_uz, _resolve_pdf_fonts
from app.features.textile.dataset import FACTORY_NAME
from app.features.textile.engine import compute_order_summary
from app.features.textile.repository import (
    fetch_all_orders,
    fetch_all_skills,
    seed_textile_data,
)
from app.features.textile.schemas import OrderSummary, SourceMode

logger = get_logger("hackathon.opportunities")

TELEGRAM_API_BASE = "https://api.telegram.org"
META_FACTORY_PROFILE_KEY = "opportunities_factory_profile"


class _GeneratedCopy(BaseModel):
    text: str = Field(..., min_length=20, max_length=1500)


def _normalize_telegram_channel(raw: str, fallback: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith(("https://t.me/", "http://t.me/")):
        cleaned = cleaned.split("t.me/", 1)[1].split("?")[0].strip("/")
    cleaned = cleaned.lstrip("@").strip()
    if not cleaned:
        return fallback
    return f"@{cleaned}"


def _default_factory_profile() -> FactoryProfile:
    settings = get_settings()
    default_channel = _normalize_telegram_channel(
        settings.telegram_job_channel or TELEGRAM_CHANNEL_HANDLE,
        TELEGRAM_CHANNEL_HANDLE,
    )
    return FactoryProfile(
        factory_name=FACTORY_NAME,
        region=DEFAULT_FACTORY_REGION,
        specialization=DEFAULT_FACTORY_SPECIALIZATION,
        contact_phone=DEFAULT_FACTORY_PHONE,
        telegram_channel=default_channel,
    )


def get_factory_profile() -> FactoryProfile:
    """Load configurable textile factory profile from SQLite textile_meta (or defaults)."""
    default = _default_factory_profile()
    with get_db() as conn:
        row = conn.execute(
            "SELECT value FROM textile_meta WHERE key = ?",
            (META_FACTORY_PROFILE_KEY,),
        ).fetchone()
    if row is None:
        return default
    try:
        parsed = json.loads(str(row["value"]))
        if isinstance(parsed, dict):
            return FactoryProfile(
                factory_name=str(parsed.get("factory_name") or default.factory_name).strip(),
                region=str(parsed.get("region") or default.region).strip(),
                specialization=str(parsed.get("specialization") or default.specialization).strip(),
                contact_phone=str(parsed.get("contact_phone") or default.contact_phone).strip(),
                telegram_channel=_normalize_telegram_channel(
                    str(parsed.get("telegram_channel") or default.telegram_channel),
                    default.telegram_channel,
                ),
            )
    except (json.JSONDecodeError, TypeError, ValueError):
        return default
    return default


def update_factory_profile(req: FactoryProfileUpdate) -> FactoryProfile:
    """Persist updated Uzbekistan textile factory profile inside SQLite textile_meta."""
    default = _default_factory_profile()
    profile = FactoryProfile(
        factory_name=req.factory_name.strip(),
        region=req.region.strip(),
        specialization=req.specialization.strip(),
        contact_phone=req.contact_phone.strip(),
        telegram_channel=_normalize_telegram_channel(
            req.telegram_channel,
            default.telegram_channel,
        ),
    )
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO textile_meta (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (META_FACTORY_PROFILE_KEY, profile.model_dump_json()),
        )
    return profile


def _load_orders_and_skills() -> tuple[list[OrderSummary], list[dict[str, Any]]]:
    raw_orders = fetch_all_orders()
    if not raw_orders:
        seed_textile_data(reset=False)
        raw_orders = fetch_all_orders()

    raw_skills = fetch_all_skills()
    if not raw_skills:
        seed_textile_data(reset=False)
        raw_skills = fetch_all_skills()

    orders = [compute_order_summary(r) for r in raw_orders]
    return orders, raw_skills


def _skill_localized_label(skill_code: str, fallback_uz: str) -> LocalizedText:
    key = skill_code.strip().lower()
    if key in SKILL_LABELS:
        return SKILL_LABELS[key]
    short_uz = fallback_uz.split(" (")[0].strip() or skill_code
    return LocalizedText(uz=short_uz, ru=short_uz, en=short_uz)


def _is_https_public_url(url: str) -> bool:
    parsed = urlparse(url)
    return parsed.scheme == "https" and (parsed.hostname or "").lower() not in {
        "",
        "localhost",
        "127.0.0.1",
        "0.0.0.0",
    }


def _build_apply_url(skill_code: str) -> str:
    base_url = get_settings().public_app_url.rstrip("/")
    return f"{base_url}/apply?skill={quote(skill_code)}"


def _append_apply_link_if_needed(text: str, apply_url: str, lang: LangCode) -> str:
    if _is_https_public_url(apply_url):
        return text
    if lang == "ru":
        line = f"📝 Подать заявку: {apply_url}"
    elif lang == "en":
        line = f"📝 Apply online: {apply_url}"
    else:
        line = f"📝 Ariza topshirish: {apply_url}"
    return f"{text.rstrip()}\n\n{line}"


def _format_telegram_html(text: str) -> str:
    """Format vacancy copy cleanly for Telegram HTML parse_mode with strict escaping."""
    lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
    if not lines:
        return ""
    headline = f"<b>{html.escape(lines[0])}</b>"
    if len(lines) == 1:
        return headline
    body = "\n".join(html.escape(line) for line in lines[1:])
    return f"{headline}\n{body}"


def _extract_telegram_error_detail(exc: Exception) -> str:
    if isinstance(exc, httpx.HTTPStatusError) and exc.response is not None:
        try:
            body = exc.response.json()
            if isinstance(body, dict) and isinstance(body.get("description"), str):
                return body["description"].strip()
        except ValueError:
            pass
        return f"HTTP {exc.response.status_code}"
    return str(exc) or exc.__class__.__name__


def _build_friendly_telegram_error(channel: str, raw_detail: str) -> str:
    lowered = raw_detail.lower()
    if any(k in lowered for k in ("admin", "rights", "member", "kicked", "chat not found")):
        return f"Botni {channel} kanaliga admin qilib qo'shing ({raw_detail})"
    return f"Telegramga yuborishda xatolik ({channel}): {raw_detail}"


def _send_job_post_to_telegram(
    text: str,
    *,
    apply_url: str,
    target_channel: str,
) -> tuple[bool, str | None, str | None, str, str, str]:
    """Send live Bot API sendMessage to configured factory channel with inline button on HTTPS."""
    settings = get_settings()
    token = settings.telegram_bot_token
    channel = _normalize_telegram_channel(
        target_channel,
        settings.telegram_job_channel or TELEGRAM_CHANNEL_HANDLE,
    )
    slug = channel.lstrip("@").strip()
    channel_url = f"https://t.me/{slug}" if slug else TELEGRAM_CHANNEL_URL

    if not token:
        return False, None, None, "demo-sent", channel, channel_url

    payload: dict[str, Any] = {
        "chat_id": channel,
        "text": _format_telegram_html(text),
        "parse_mode": "HTML",
    }
    if _is_https_public_url(apply_url):
        payload["reply_markup"] = {
            "inline_keyboard": [[{"text": "📝 Ariza topshirish", "url": apply_url}]]
        }

    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/sendMessage",
                json=payload,
            )
            resp.raise_for_status()
            body = resp.json()
            if isinstance(body, dict) and body.get("ok") is True:
                result = body.get("result")
                msg_id = result.get("message_id") if isinstance(result, dict) else None
                post_url = (
                    f"https://t.me/{slug}/{msg_id}"
                    if slug and isinstance(msg_id, int)
                    else channel_url
                )
                return True, post_url, None, "telegram-live", channel, channel_url
            raw_desc = (
                str(body.get("description", "Unknown Telegram error"))
                if isinstance(body, dict)
                else "Invalid Telegram response"
            )
            err_msg = _build_friendly_telegram_error(channel, raw_desc)
            return False, None, err_msg, "fallback-error", channel, channel_url
    except (httpx.HTTPError, OSError, ValueError) as exc:
        raw_detail = _extract_telegram_error_detail(exc)
        err_msg = _build_friendly_telegram_error(channel, raw_detail)
        logger.warning(
            "Telegram channel post failed; returning resilient fallback",
            extra={"extra_fields": {"channel": channel, "error": raw_detail}},
        )
        return False, None, err_msg, "fallback-error", channel, channel_url


def _match_skill_row(raw_skills: list[dict[str, Any]], query: str) -> dict[str, Any] | None:
    normalized = query.strip().lower()
    exact = next(
        (
            r
            for r in raw_skills
            if str(r["skill_code"]).lower() == normalized
            or normalized in str(r["skill_label_uz"]).lower()
        ),
        None,
    )
    if exact is not None:
        return exact
    if "tikuv" in normalized or "sew" in normalized or "шве" in normalized:
        sewing = [r for r in raw_skills if str(r["skill_code"]) in {"overlock", "raspashivka"}]
        if sewing:
            sewing.sort(
                key=lambda r: int(r["required_count"]) - int(r["present_count"]),
                reverse=True,
            )
            return sewing[0]
    return None


def _row_to_candidate(row: Any) -> CandidateRecord:
    skill_code = str(row["skill"]).strip().lower()
    return CandidateRecord(
        id=int(row["id"]),
        full_name=str(row["full_name"]),
        phone=str(row["phone"]),
        skill=skill_code,
        skill_label=_skill_localized_label(skill_code, skill_code),
        experience_years=max(0, int(row["experience_years"])),
        note=str(row["note"] or ""),
        status=row["status"],
        created_at=str(row["created_at"]),
    )


def apply_candidate(req: CandidateApplyRequest) -> CandidateRecord:
    """Persist a public job applicant into SQLite textile_candidates with status='NEW'."""
    full_name = req.full_name.strip()
    phone = req.phone.strip()
    skill = req.skill.strip().lower()
    note = req.note.strip()

    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO textile_candidates (full_name, phone, skill, experience_years, note, status)
            VALUES (?, ?, ?, ?, ?, 'NEW')
            """,
            (full_name, phone, skill, req.experience_years, note),
        )
        new_id = int(cursor.lastrowid or 0)
        row = conn.execute(
            "SELECT * FROM textile_candidates WHERE id = ?",
            (new_id,),
        ).fetchone()
    if row is None:
        raise RuntimeError("Failed to persist candidate application")
    return _row_to_candidate(row)


def list_candidates() -> CandidatesListResponse:
    """Return all real applicants from SQLite ordered newest first."""
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM textile_candidates ORDER BY id DESC").fetchall()
    return CandidatesListResponse(candidates=[_row_to_candidate(r) for r in rows])


def _apply_skill_hire_increment(
    conn: Any,
    skill_input: str,
) -> tuple[int, int, str | None, float | None]:
    """Increment matching textile_skills.present_count (+1) and relieve top delayed order."""
    all_skills = [
        dict(r) for r in conn.execute("SELECT * FROM textile_skills ORDER BY rowid ASC").fetchall()
    ]
    matched = _match_skill_row(all_skills, skill_input)
    if matched is None and all_skills:
        all_skills.sort(
            key=lambda r: int(r["required_count"]) - int(r["present_count"]),
            reverse=True,
        )
        matched = all_skills[0]

    if matched is None:
        return 1, 1, None, None

    code = str(matched["skill_code"])
    required_count = max(1, int(matched["required_count"]))
    new_present = int(matched["present_count"]) + 1
    conn.execute(
        "UPDATE textile_skills SET present_count = ? WHERE skill_code = ?",
        (new_present, code),
    )

    updated_order_id: str | None = None
    updated_delay_days: float | None = None

    order_row: Any = None
    if code == "overlock":
        order_row = conn.execute(
            """
            SELECT * FROM textile_orders
            WHERE absent_overlock > 0
            ORDER BY absent_overlock DESC, deadline_days ASC
            LIMIT 1
            """
        ).fetchone()
        if order_row is not None:
            updated_order_id = str(order_row["order_id"])
            conn.execute(
                """
                UPDATE textile_orders
                SET absent_overlock = MAX(0, absent_overlock - 1),
                    present_workers = MIN(assigned_workers, present_workers + 1)
                WHERE order_id = ?
                """,
                (updated_order_id,),
            )
    elif code == "raspashivka":
        order_row = conn.execute(
            """
            SELECT * FROM textile_orders
            WHERE absent_raspashivka > 0
            ORDER BY absent_raspashivka DESC, deadline_days ASC
            LIMIT 1
            """
        ).fetchone()
        if order_row is not None:
            updated_order_id = str(order_row["order_id"])
            conn.execute(
                """
                UPDATE textile_orders
                SET absent_raspashivka = MAX(0, absent_raspashivka - 1),
                    present_workers = MIN(assigned_workers, present_workers + 1)
                WHERE order_id = ?
                """,
                (updated_order_id,),
            )
    elif code == "dazmolchi":
        order_row = conn.execute(
            """
            SELECT * FROM textile_orders
            WHERE qc_passed_qty > packed_qty
            ORDER BY (qc_passed_qty - packed_qty) DESC, deadline_days ASC
            LIMIT 1
            """
        ).fetchone()
        if order_row is not None:
            updated_order_id = str(order_row["order_id"])
            conn.execute(
                """
                UPDATE textile_orders
                SET packed_qty = MIN(qc_passed_qty, packed_qty + 250),
                    present_workers = MIN(assigned_workers, present_workers + 1)
                WHERE order_id = ?
                """,
                (updated_order_id,),
            )

    if updated_order_id is None:
        fallback_order = conn.execute(
            """
            SELECT * FROM textile_orders
            WHERE present_workers < assigned_workers
            ORDER BY deadline_days ASC
            LIMIT 1
            """
        ).fetchone()
        if fallback_order is not None:
            updated_order_id = str(fallback_order["order_id"])
            conn.execute(
                """
                UPDATE textile_orders
                SET present_workers = MIN(assigned_workers, present_workers + 1)
                WHERE order_id = ?
                """,
                (updated_order_id,),
            )

    if updated_order_id is not None:
        refreshed = conn.execute(
            "SELECT * FROM textile_orders WHERE order_id = ?",
            (updated_order_id,),
        ).fetchone()
        if refreshed is not None:
            updated_delay_days = compute_order_summary(dict(refreshed)).projected_delay_days

    return new_present, required_count, updated_order_id, updated_delay_days


def update_candidate_status(
    candidate_id: int,
    req: UpdateCandidateStatusRequest,
) -> CandidateStatusUpdateResponse:
    """Transition candidate status; increment textile_skills (+1) once when moving to HIRED."""
    _load_orders_and_skills()

    skill_updated = False
    new_present: int | None = None
    required_count: int | None = None
    updated_order_id: str | None = None
    updated_delay_days: float | None = None

    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM textile_candidates WHERE id = ?",
            (candidate_id,),
        ).fetchone()
        if row is None:
            raise KeyError(f"Nomzod topilmadi: {candidate_id}")

        prev_status = str(row["status"])
        next_status = req.status
        candidate_skill = str(row["skill"])

        conn.execute(
            "UPDATE textile_candidates SET status = ? WHERE id = ?",
            (next_status, candidate_id),
        )

        if next_status == "HIRED" and prev_status != "HIRED":
            (
                new_present,
                required_count,
                updated_order_id,
                updated_delay_days,
            ) = _apply_skill_hire_increment(conn, candidate_skill)
            skill_updated = True

        updated_row = conn.execute(
            "SELECT * FROM textile_candidates WHERE id = ?",
            (candidate_id,),
        ).fetchone()

    candidate = _row_to_candidate(updated_row)
    name = candidate.full_name

    if req.status == "INTERVIEW":
        msg = LocalizedText(
            uz=f"{name} suhbat bosqichiga o'tkazildi",
            ru=f"{name}: назначено собеседование",
            en=f"{name} moved to Interview stage",
        )
    elif req.status == "REJECTED":
        msg = LocalizedText(
            uz=f"{name} arizasi rad etildi",
            ru=f"Заявка {name} отклонена",
            en=f"{name} marked as rejected",
        )
    elif skill_updated and new_present is not None and required_count is not None:
        suffix_uz = f" ({updated_order_id} liniyasi kuchaytirildi)" if updated_order_id else ""
        suffix_ru = f" (линия {updated_order_id} усилена)" if updated_order_id else ""
        suffix_en = f" ({updated_order_id} line reinforced)" if updated_order_id else ""
        msg = LocalizedText(
            uz=f"{name} ishga qabul qilindi: {new_present}/{required_count}{suffix_uz}",
            ru=f"{name} принят(а) в штат: {new_present}/{required_count}{suffix_ru}",
            en=f"{name} hired: {new_present}/{required_count}{suffix_en}",
        )
    else:
        msg = LocalizedText(
            uz=f"{name} allaqachon ishga qabul qilingan",
            ru=f"{name} уже принят(а) в штат",
            en=f"{name} is already hired",
        )

    return CandidateStatusUpdateResponse(
        candidate=candidate,
        skill_updated=skill_updated,
        new_present=new_present,
        required_count=required_count,
        updated_order_id=updated_order_id,
        updated_delay_days=updated_delay_days,
        message=msg,
    )


def get_skills_gap() -> SkillsGapResponse:
    """Calculate staffing deficit and daily loss strictly from SQLite using live profile name."""
    profile = get_factory_profile()
    orders, raw_skills = _load_orders_and_skills()
    total_daily_capacity = sum(o.daily_capacity_qty for o in orders)
    avg_line_capacity = round(total_daily_capacity / max(1, len(orders)))
    avg_piece_rate_uzs = (
        round(sum(o.piece_rate_uzs for o in orders) / len(orders))
        if orders
        else 6_500
    )

    items: list[SkillGapItem] = []
    for row in raw_skills:
        req = max(1, int(row["required_count"]))
        pres = max(0, int(row["present_count"]))
        if pres >= req:
            continue

        missing = req - pres
        code = str(row["skill_code"])
        penalty_pct = SKILL_PENALTY_PCT.get(code, DEFAULT_SKILL_PENALTY_PCT)
        loss_pct = round(min(45.0, missing * penalty_pct), 1)
        affected_lines = max(1, min(len(orders), missing))
        daily_lost_units = round(avg_line_capacity * affected_lines * (loss_pct / 100.0))
        daily_loss_uzs = daily_lost_units * avg_piece_rate_uzs

        items.append(
            SkillGapItem(
                skill_code=code,
                skill_label=_skill_localized_label(code, str(row["skill_label_uz"])),
                required_count=req,
                present_count=pres,
                missing_count=missing,
                penalty_pct_per_worker=penalty_pct,
                daily_capacity_loss_pct=loss_pct,
                daily_lost_units=daily_lost_units,
                daily_loss_uzs=daily_loss_uzs,
            )
        )

    return SkillsGapResponse(
        factory_name=profile.factory_name,
        total_missing_workers=sum(i.missing_count for i in items),
        total_daily_lost_units=sum(i.daily_lost_units for i in items),
        total_daily_loss_uzs=sum(i.daily_loss_uzs for i in items),
        items=items,
    )


def _generate_text_with_fallback(
    *,
    namespace: str,
    cache_key: str,
    prompt: str,
    fallback_text: str,
) -> tuple[str, SourceMode]:
    settings = get_settings()
    engine = DeterministicResilienceEngine()

    def _live() -> dict[str, Any]:
        model_name = settings.gemini_model or "gemini-4-hydrogen"
        client = genai.Client(
            vertexai=settings.gemini_use_vertexai,
            api_key=settings.gemini_api_key,
            http_options={"timeout": int(settings.ai_timeout_seconds * 1000)},
        )
        if settings.gemini_use_vertexai:
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": _GeneratedCopy,
                },
            )
            if not resp.text:
                raise ValueError("Empty Gemini copy response")
            return _GeneratedCopy.model_validate_json(resp.text).model_dump()

        interaction = client.interactions.create(
            model=model_name,
            input=prompt,
            response_format=_GeneratedCopy.model_json_schema(),
            response_mime_type="application/json",
            api_version="v1beta",
            timeout=settings.ai_timeout_seconds,
        )
        if not interaction.output_text:
            raise ValueError("Empty Gemini interaction copy response")
        return _GeneratedCopy.model_validate_json(interaction.output_text).model_dump()

    use_live_gemini = bool(settings.gemini_api_key) and not settings.demo_fallback
    res, source_mode, _ = engine.execute_with_fallback(
        namespace=namespace,
        payload=cache_key,
        live_fn=_live if use_live_gemini else None,
        fallback_fn=lambda: {"text": fallback_text},
    )
    return str(res["text"]).strip(), source_mode  # type: ignore[return-value]


def generate_job_post(req: JobPostRequest) -> JobPostResponse:
    """Draft localized vacancy copy using dynamic factory profile and publish to Telegram."""
    _, raw_skills = _load_orders_and_skills()
    matched = _match_skill_row(raw_skills, req.skill)
    if matched is None:
        raise KeyError(f"Kasb topilmadi: {req.skill}")

    profile = get_factory_profile()
    channel = profile.telegram_channel
    slug = channel.lstrip("@").strip()
    channel_url = f"https://t.me/{slug}" if slug else TELEGRAM_CHANNEL_URL

    code = str(matched["skill_code"])
    missing = max(1, int(matched["required_count"]) - int(matched["present_count"]))
    loc_label = _skill_localized_label(code, str(matched["skill_label_uz"]))
    label_in_lang = getattr(loc_label, req.lang)
    apply_url = _build_apply_url(code)

    fallback_text = build_fallback_job_post(
        skill_label=label_in_lang,
        missing_count=missing,
        factory_name=profile.factory_name,
        region=profile.region,
        contact_phone=profile.contact_phone,
        telegram_channel=channel,
        lang=req.lang,
    )
    prompt = (
        f"Write a short, practical factory recruitment post in language '{req.lang}' "
        f"for {missing} open role(s) of '{label_in_lang}' at {profile.factory_name} "
        f"in {profile.region}, Uzbekistan (specialization: {profile.specialization}). "
        f"Include phone {profile.contact_phone} and Telegram channel {channel}. "
        "Keep it under 60 words, clear bullet style."
    )
    base_text, source_mode = _generate_text_with_fallback(
        namespace="opportunities-job-post",
        cache_key=(
            f"{code}:{missing}:{req.lang}:{profile.factory_name}:{profile.region}:"
            f"{profile.contact_phone}:{channel}:v4"
        ),
        prompt=prompt,
        fallback_text=fallback_text,
    )
    telegram_body = _append_apply_link_if_needed(base_text, apply_url, req.lang)

    sent_live = False
    post_url: str | None = None
    telegram_error: str | None = None
    delivery_status = "draft-only"
    if req.send_to_telegram:
        (
            sent_live,
            post_url,
            telegram_error,
            delivery_status,
            channel,
            channel_url,
        ) = _send_job_post_to_telegram(
            telegram_body,
            apply_url=apply_url,
            target_channel=channel,
        )

    return JobPostResponse(
        skill=code,
        lang=req.lang,
        missing_count=missing,
        post_text=telegram_body,
        source_mode=source_mode,
        telegram_channel=channel,
        telegram_url=channel_url,
        apply_url=apply_url,
        sent_live=sent_live,
        telegram_sent_live=sent_live,
        post_url=post_url,
        telegram_error=telegram_error,
        delivery_status=delivery_status,
    )


def _compute_factory_facts() -> tuple[int, int, float, int, int, list[OrderSummary]]:
    orders, raw_skills = _load_orders_and_skills()
    daily_capacity = sum(o.daily_capacity_qty for o in orders)
    active_orders = len(orders)
    green_count = sum(1 for o in orders if o.status == "GREEN")
    on_time_pct = round((green_count / max(1, active_orders)) * 100.0, 1)
    present_workers = sum(int(r["present_count"]) for r in raw_skills)
    required_workers = sum(int(r["required_count"]) for r in raw_skills)
    return (
        daily_capacity,
        active_orders,
        on_time_pct,
        present_workers,
        required_workers,
        orders,
    )


def _translate_product_en(product_name_uz: str) -> str:
    return PRODUCT_NAME_EN_MAP.get(
        product_name_uz,
        product_name_uz.split(" (")[0].strip() or "Textile Garment",
    )


def get_buyer_brief() -> BuyerBriefResponse:
    """Build real-data metrics, clean B2B showcase rows, and English outreach letter."""
    profile = get_factory_profile()
    (
        daily_capacity,
        active_orders,
        on_time_pct,
        present_workers,
        required_workers,
        orders,
    ) = _compute_factory_facts()

    showcase_lines: list[ShowcaseLineItem] = [
        ShowcaseLineItem(
            order_id=o.order_id,
            line_id=o.line_id,
            product_name_en=_translate_product_en(o.product_name),
            business_model=o.business_model,
            total_qty=o.total_qty,
            daily_capacity_qty=o.daily_capacity_qty,
        )
        for o in orders
    ]
    core_products_en = list(dict.fromkeys(line.product_name_en for line in showcase_lines))
    sample_lines = ", ".join(core_products_en[:4])

    fallback_letter_en = (
        f"Subject: Garment Production Capacity Available — {profile.factory_name} ({profile.region}, Uzbekistan)\n\n"
        "Dear Sourcing Team,\n\n"
        f"We are {profile.factory_name}, an export-ready textile manufacturer in {profile.region}, Uzbekistan "
        f"({profile.specialization}) running {active_orders} active production orders across {len(orders)} lines.\n\n"
        "Verified Operational Snapshot:\n"
        f"• Current Daily Sewing Output Capacity: {daily_capacity:,} pcs/day\n"
        f"• Active Specialists on Floor: {present_workers} / {required_workers} operators\n"
        f"• On-Schedule Delivery Rate: {on_time_pct:.1f}%\n"
        f"• Core Product Lines: {sample_lines}\n\n"
        f"Direct Contact: {profile.contact_phone} · {profile.telegram_channel}\n"
        "Our 1-page Factory Capacity Passport PDF is attached for your review. "
        "Please let us know if you would like to schedule a sample batch or video line tour.\n\n"
        f"Best regards,\nManagement Team — {profile.factory_name}"
    )
    buyer_prompt = (
        f"Write a concise English B2B outreach email with Subject line for {profile.factory_name} "
        f"in {profile.region}, Uzbekistan (specialization: {profile.specialization}). "
        f"Include ONLY these live SQLite metrics: {daily_capacity:,} pcs/day capacity, "
        f"{active_orders} active orders, {present_workers}/{required_workers} specialists, "
        f"{on_time_pct:.1f}% on-time delivery, lines: {sample_lines}, contact {profile.contact_phone}."
    )
    letter_en, _ = _generate_text_with_fallback(
        namespace="opportunities-buyer-brief",
        cache_key=(
            f"{profile.factory_name}:{profile.region}:{profile.specialization}:"
            f"{profile.contact_phone}:{daily_capacity}:{active_orders}:{on_time_pct:.1f}:{present_workers}:v2"
        ),
        prompt=buyer_prompt,
        fallback_text=fallback_letter_en,
    )

    return BuyerBriefResponse(
        factory_name=profile.factory_name,
        region=profile.region,
        specialization=profile.specialization,
        contact_phone=profile.contact_phone,
        total_daily_capacity_units=daily_capacity,
        active_orders_count=active_orders,
        on_time_pct=on_time_pct,
        total_present_workers=present_workers,
        total_required_workers=required_workers,
        core_products_en=core_products_en,
        showcase_lines=showcase_lines,
        buyer_letter_en=letter_en,
    )


def build_factory_passport_pdf(lang: LangCode = "en") -> bytes:
    """Render a 1-page editorial PDF Factory Passport using dynamic factory profile + SQLite."""
    profile = get_factory_profile()
    (
        daily_capacity,
        active_orders,
        on_time_pct,
        present_workers,
        required_workers,
        orders,
    ) = _compute_factory_facts()
    total_qty = sum(o.total_qty for o in orders)
    packed_qty = sum(o.packed_qty for o in orders)
    fob_count = sum(1 for o in orders if o.business_model == "FOB")
    cmt_count = sum(1 for o in orders if o.business_model == "CMT")

    labels: dict[LangCode, dict[str, str]] = {
        "en": {
            "kicker": "FACTORY CAPACITY PASSPORT · LIVE PRODUCTION DATA",
            "subtitle": f"{profile.specialization} · {profile.region}, Uzbekistan · {profile.contact_phone}",
            "summary_heading": "1. Verified Production Snapshot",
            "cap_label": "Daily Output Capacity",
            "cap_val": f"{daily_capacity:,} pcs/day",
            "orders_label": "Active Orders",
            "orders_val": f"{active_orders} ({fob_count} FOB / {cmt_count} CMT)",
            "ontime_label": "On-Schedule Rate (GREEN)",
            "ontime_val": f"{on_time_pct:.1f}%",
            "staff_label": "Active Workforce",
            "staff_val": f"{present_workers} / {required_workers} specialists",
            "overview_heading": "2. Operational Overview",
            "overview": (
                f"{profile.factory_name} ({profile.region}, Uzbekistan · {profile.specialization}) "
                f"currently manages {active_orders} production orders totaling {total_qty:,} garments "
                f"({packed_qty:,} pcs already QC-passed and packed). "
                "Production stages (Cut -> Sew -> QC -> Pack) are tracked live per line."
            ),
            "lines_heading": "3. Active Product Portfolio",
            "col_order": "Order / Line",
            "col_product": "Garment Line",
            "col_qty": "Volume",
            "col_cap": "Capacity",
            "footer": f"Generated strictly from live shop-floor database · {profile.factory_name} ({profile.region})",
        },
        "uz": {
            "kicker": "FABRIKA PASPORTI · BAZADAGI JONLI RAQAMLAR",
            "subtitle": f"{profile.specialization} · {profile.region}, O'zbekiston · {profile.contact_phone}",
            "summary_heading": "1. Tasdiqlangan ishlab chiqarish ko'rsatkichlari",
            "cap_label": "Kunlik quvvat",
            "cap_val": f"{daily_capacity:,} dona/kun",
            "orders_label": "Faol buyurtmalar",
            "orders_val": f"{active_orders} ta ({fob_count} FOB / {cmt_count} CMT)",
            "ontime_label": "O'z vaqtida topshirish (Yashil)",
            "ontime_val": f"{on_time_pct:.1f}%",
            "staff_label": "Faol xodimlar",
            "staff_val": f"{present_workers} / {required_workers} mutaxassis",
            "overview_heading": "2. Qisqa tavsif",
            "overview": (
                f"{profile.factory_name} ({profile.region}, yo'nalish: {profile.specialization}) "
                f"ayni damda jami {total_qty:,} dona hajmdagi {active_orders} ta buyurtma ustida ishlamoqda "
                f"({packed_qty:,} dona qadoqlashdan o'tgan). Har bir patok jonli nazoratda."
            ),
            "lines_heading": "3. Faol buyurtma va patoklar",
            "col_order": "Buyurtma / Patok",
            "col_product": "Mahsulot",
            "col_qty": "Hajm",
            "col_cap": "Quvvat",
            "footer": f"Ma'lumotlar ishlab chiqarish bazasidan olindi · {profile.factory_name} ({profile.region})",
        },
        "ru": {
            "kicker": "ПАСПОРТ ФАБРИКИ · АКТУАЛЬНЫЕ ДАННЫЕ БАЗЫ",
            "subtitle": f"{profile.specialization} · {profile.region}, Узбекистан · {profile.contact_phone}",
            "summary_heading": "1. Подтверждённые показатели производства",
            "cap_label": "Суточная мощность",
            "cap_val": f"{daily_capacity:,} изд./день",
            "orders_label": "Активные заказы",
            "orders_val": f"{active_orders} ({fob_count} FOB / {cmt_count} CMT)",
            "ontime_label": "Выполнение в срок (Зел.)",
            "ontime_val": f"{on_time_pct:.1f}%",
            "staff_label": "Персонал на смене",
            "staff_val": f"{present_workers} / {required_workers} специалистов",
            "overview_heading": "2. Краткое описание",
            "overview": (
                f"{profile.factory_name} ({profile.region}, специализация: {profile.specialization}) "
                f"ведёт {active_orders} активных заказа общим объёмом {total_qty:,} изделий "
                f"({packed_qty:,} шт. уже упаковано после ОТК). Учёт ведётся в реальном времени."
            ),
            "lines_heading": "3. Активные линии и ассортимент",
            "col_order": "Заказ / Линия",
            "col_product": "Изделие",
            "col_qty": "Объём",
            "col_cap": "Мощность",
            "footer": f"Сформировано по данным живой базы цеха · {profile.factory_name} ({profile.region})",
        },
    }
    copy = labels[lang]

    font_reg, font_bold = _resolve_pdf_fonts()
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    margin_x = 18 * mm

    emerald = colors.HexColor("#10B981")
    emerald_soft = colors.HexColor("#ECFDF5")
    ink = colors.HexColor("#0F172A")
    muted = colors.HexColor("#475569")
    border = colors.HexColor("#CBD5E1")

    c.setFillColor(emerald)
    c.setFont(font_bold, 8.5)
    c.drawString(margin_x, h - 18 * mm, _norm_uz(copy["kicker"]))

    c.setFillColor(ink)
    c.setFont(font_bold, 18)
    c.drawString(margin_x, h - 26 * mm, _norm_uz(profile.factory_name))

    c.setFillColor(muted)
    c.setFont(font_reg, 9.5)
    c.drawString(margin_x, h - 32 * mm, _norm_uz(copy["subtitle"]))

    c.setStrokeColor(emerald)
    c.setLineWidth(1.6)
    c.line(margin_x, h - 35 * mm, w - margin_x, h - 35 * mm)

    y = h - 45 * mm
    c.setFillColor(ink)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, _norm_uz(copy["summary_heading"]))

    box_w = (w - 2 * margin_x - 6 * mm) / 2
    box_h = 16 * mm
    metrics = [
        (copy["cap_label"], copy["cap_val"]),
        (copy["orders_label"], copy["orders_val"]),
        (copy["ontime_label"], copy["ontime_val"]),
        (copy["staff_label"], copy["staff_val"]),
    ]
    for idx, (m_label, m_val) in enumerate(metrics):
        col = idx % 2
        row = idx // 2
        bx = margin_x + col * (box_w + 6 * mm)
        by = y - 6 * mm - (row + 1) * box_h - row * 4 * mm
        c.setFillColor(emerald_soft)
        c.setStrokeColor(colors.HexColor("#A7F3D0"))
        c.setLineWidth(0.8)
        c.roundRect(bx, by, box_w, box_h, 3, fill=1, stroke=1)
        c.setFillColor(muted)
        c.setFont(font_reg, 8.5)
        c.drawString(bx + 4 * mm, by + 10.5 * mm, _norm_uz(m_label))
        c.setFillColor(ink)
        c.setFont(font_bold, 11)
        c.drawString(bx + 4 * mm, by + 4 * mm, _norm_uz(m_val))

    y -= 48 * mm
    c.setFillColor(ink)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, _norm_uz(copy["overview_heading"]))
    y -= 6 * mm
    c.setFillColor(muted)
    c.setFont(font_reg, 9.2)
    for line_txt in textwrap.wrap(_norm_uz(copy["overview"]), width=92):
        c.drawString(margin_x, y, line_txt)
        y -= 4.8 * mm

    y -= 6 * mm
    c.setFillColor(ink)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, _norm_uz(copy["lines_heading"]))
    y -= 6 * mm

    c.setFillColor(colors.HexColor("#F8FAFC"))
    c.rect(margin_x, y - 2 * mm, w - 2 * margin_x, 7 * mm, fill=1, stroke=0)
    c.setFillColor(muted)
    c.setFont(font_bold, 8.2)
    c.drawString(margin_x + 2 * mm, y, _norm_uz(copy["col_order"]))
    c.drawString(margin_x + 42 * mm, y, _norm_uz(copy["col_product"]))
    c.drawString(margin_x + 114 * mm, y, _norm_uz(copy["col_qty"]))
    c.drawString(margin_x + 144 * mm, y, _norm_uz(copy["col_cap"]))
    y -= 6.5 * mm

    c.setStrokeColor(border)
    c.setLineWidth(0.5)
    for order in orders[:8]:
        c.setFillColor(ink)
        c.setFont(font_reg, 8.4)
        prod_display = _translate_product_en(order.product_name) if lang == "en" else order.product_name
        c.drawString(margin_x + 2 * mm, y, _norm_uz(f"{order.order_id} · {order.line_id}"))
        c.drawString(margin_x + 42 * mm, y, _norm_uz(prod_display[:34]))
        c.drawString(margin_x + 114 * mm, y, f"{order.total_qty:,}")
        c.drawString(margin_x + 144 * mm, y, f"{order.daily_capacity_qty}/d")
        c.line(margin_x, y - 2.2 * mm, w - margin_x, y - 2.2 * mm)
        y -= 6.5 * mm

    c.setFillColor(muted)
    c.setFont(font_reg, 8)
    c.drawString(margin_x, 15 * mm, _norm_uz(copy["footer"]))

    c.showPage()
    c.save()
    return buf.getvalue()


def list_grants() -> GrantsResponse:
    """Return official government & international programs universal to Uzbekistan factories."""
    return GrantsResponse(grants=OFFICIAL_GRANTS)


def generate_grant_draft(req: GrantDraftRequest) -> GrantDraftResponse:
    """Build grant application rationale strictly from dynamic factory profile & SQLite stats."""
    grant = next((g for g in OFFICIAL_GRANTS if g.grant_id == req.grant_id), None)
    if grant is None:
        raise KeyError(f"Grant topilmadi: {req.grant_id}")

    profile = get_factory_profile()
    (
        daily_capacity,
        active_orders,
        on_time_pct,
        present_workers,
        required_workers,
        orders,
    ) = _compute_factory_facts()
    missing_workers = max(0, required_workers - present_workers)
    fob_count = sum(1 for o in orders if o.business_model == "FOB")
    grant_title = getattr(grant.title, req.lang)

    fallback_text = build_fallback_grant_draft(
        grant_title=grant_title,
        grant_id=grant.grant_id,
        factory_name=profile.factory_name,
        region=profile.region,
        specialization=profile.specialization,
        daily_capacity_units=daily_capacity,
        active_orders_count=active_orders,
        present_workers=present_workers,
        required_workers=required_workers,
        missing_workers=missing_workers,
        on_time_pct=on_time_pct,
        fob_count=fob_count,
        lang=req.lang,
    )
    prompt = (
        f"Draft a concise grant application rationale in language '{req.lang}' for '{grant_title}'. "
        f"Use ONLY these verified factory figures: Factory={profile.factory_name}, "
        f"Region={profile.region}, Specialization={profile.specialization}, "
        f"Capacity={daily_capacity} pcs/day, Active Orders={active_orders} ({fob_count} FOB), "
        f"On-Schedule Rate={on_time_pct:.1f}%, Workforce={present_workers}/{required_workers} ({missing_workers} missing). "
        "Keep it under 95 words, formal and practical."
    )
    text, source_mode = _generate_text_with_fallback(
        namespace="opportunities-grant-draft",
        cache_key=(
            f"{grant.grant_id}:{req.lang}:{profile.factory_name}:{profile.region}:"
            f"{profile.specialization}:{daily_capacity}:{missing_workers}:v3"
        ),
        prompt=prompt,
        fallback_text=fallback_text,
    )
    return GrantDraftResponse(
        grant_id=grant.grant_id,
        lang=req.lang,
        draft_text=text,
        source_mode=source_mode,
        is_demo=grant.is_demo,
    )


def get_agent_plan() -> AgentPlanResponse:
    """Inspect SQLite & dynamic factory profile to outline autopilot actions."""
    profile = get_factory_profile()
    gap = get_skills_gap()
    daily_capacity, active_orders, _, _, _, _ = _compute_factory_facts()
    channel = profile.telegram_channel
    roles_count = len(gap.items)
    missing = gap.total_missing_workers

    if missing > 0:
        summary = LocalizedText(
            uz=(
                f"{channel} kanaliga {profile.factory_name} ({profile.region}) uchun yetishmayotgan {roles_count} ta kasb "
                f"({missing} nafar usta) bo'yicha e'lon yuborish + PDF pasportni "
                f"({daily_capacity:,} dona/kun) yangilash + PQ-407 ariza qoralama tayyorlash."
            ),
            ru=(
                f"Опубликовать в {channel} вакансию от {profile.factory_name} ({profile.region}) по {roles_count} "
                f"дефицитным позициям ({missing} чел.) + обновить PDF-паспорт ({daily_capacity:,} изд./день) "
                "+ подготовить заявку ПП-407."
            ),
            en=(
                f"Post hiring CTA to {channel} for {profile.factory_name} ({profile.region}) covering "
                f"{roles_count} role(s) ({missing} specialists) + refresh Factory Passport PDF "
                f"({daily_capacity:,} pcs/day) + prepare PQ-407 draft."
            ),
        )
    else:
        summary = LocalizedText(
            uz=(
                f"{profile.factory_name}: barcha {active_orders} buyurtmada shtat to'liq — {channel} zaxira "
                f"e'lonini yangilash + B2B pasport ({daily_capacity:,} dona/kun) va PQ-407 hujjatini tayyorlash."
            ),
            ru=(
                f"{profile.factory_name}: штат по всем {active_orders} заказам укомплектован — обновить пост в "
                f"{channel} + подготовить B2B-паспорт и заявку ПП-407."
            ),
            en=(
                f"{profile.factory_name}: all {active_orders} orders staffed — sync standby notice to {channel} "
                "+ refresh B2B Factory Passport and PQ-407 draft."
            ),
        )

    return AgentPlanResponse(
        headline=LocalizedText(
            uz="AI Agent (Avtopilot)",
            ru="AI Агент (Автопилот)",
            en="AI Agent (Autopilot)",
        ),
        summary=summary,
        missing_workers=missing,
        affected_roles_count=roles_count,
        telegram_channel=channel,
        top_grant_id=PQ407_GRANT_ID,
    )


def run_autopilot_agent(req: AgentRunRequest) -> AgentRunResponse:
    """Execute end-to-end autopilot steps across SQLite skills, dynamic Telegram channel, PDF & PQ-407."""
    profile = get_factory_profile()
    gap = get_skills_gap()
    daily_capacity, active_orders, _, _, _, _ = _compute_factory_facts()
    top_skill = gap.items[0].skill_code if gap.items else "overlock"

    post_res = generate_job_post(
        JobPostRequest(skill=top_skill, lang=req.lang, send_to_telegram=True)
    )
    passport_bytes = build_factory_passport_pdf(lang="en")
    pq407_draft = generate_grant_draft(
        GrantDraftRequest(grant_id=PQ407_GRANT_ID, lang=req.lang)
    )

    missing_total = gap.total_missing_workers
    roles_total = len(gap.items)
    top_loss_uzs = gap.total_daily_loss_uzs
    channel = post_res.telegram_channel

    if post_res.sent_live:
        delivery_uz = f"{channel} kanaliga ariza havolasi bilan jonli yuborildi"
        delivery_ru = f"Отправлено в {channel} со ссылкой на анкету"
        delivery_en = f"Posted live to {channel} with application CTA"
    elif post_res.telegram_error:
        delivery_uz = post_res.telegram_error
        delivery_ru = post_res.telegram_error
        delivery_en = post_res.telegram_error
    else:
        delivery_uz = f"{channel} kanaliga zaxira namuna rejimida tayyorlandi"
        delivery_ru = f"Подготовлено в резервном режиме для {channel}"
        delivery_en = f"Prepared in fallback mode for {channel}"

    steps = [
        AgentStepLog(
            step_id="scan-skills",
            done=True,
            message=LocalizedText(
                uz="Bazadan yetishmayotgan kadrlar aniqlandi",
                ru="Дефицит кадров выявлен из базы данных",
                en="Staffing shortages scanned from SQLite",
            ),
            detail=LocalizedText(
                uz=f"{profile.factory_name}: {roles_total} ta kasbda {missing_total} nafar usta yetishmayapti (~{top_loss_uzs:,} so'm/kun)",
                ru=f"{profile.factory_name}: не хватает {missing_total} специалистов по {roles_total} позициям (~{top_loss_uzs:,} сум/день)",
                en=f"{profile.factory_name}: {missing_total} missing across {roles_total} roles (~{top_loss_uzs:,} UZS/day)",
            ),
        ),
        AgentStepLog(
            step_id="publish-telegram",
            done=post_res.sent_live or not post_res.telegram_error,
            message=LocalizedText(
                uz=f"{channel} kanaliga vakansiya yuborildi"
                if post_res.sent_live
                else f"{channel} uchun vakansiya tayyorlandi",
                ru=f"Вакансия опубликована в {channel}"
                if post_res.sent_live
                else f"Вакансия подготовлена для {channel}",
                en=f"Vacancy posted to {channel}"
                if post_res.sent_live
                else f"Vacancy prepared for {channel}",
            ),
            detail=LocalizedText(
                uz=delivery_uz,
                ru=delivery_ru,
                en=delivery_en,
            ),
        ),
        AgentStepLog(
            step_id="prepare-export-pq407",
            done=True,
            message=LocalizedText(
                uz="Eksport pasporti va PQ-407 ariza qoralamasi tayyorlandi",
                ru="Экспортный паспорт и черновик заявки ПП-407 готовы",
                en="Export passport and PQ-407 grant draft prepared",
            ),
            detail=LocalizedText(
                uz=f"{profile.factory_name} ({profile.region}) — {daily_capacity:,} dona/kun, {active_orders} ta buyurtma",
                ru=f"{profile.factory_name} ({profile.region}) — {daily_capacity:,} изд./день, {active_orders} заказов",
                en=f"{profile.factory_name} ({profile.region}) — {daily_capacity:,} pcs/day, {active_orders} orders",
            ),
        ),
    ]

    return AgentRunResponse(
        status="completed",
        lang=req.lang,
        steps=steps,
        telegram_channel=channel,
        telegram_url=post_res.telegram_url,
        apply_url=post_res.apply_url,
        sent_live=post_res.sent_live,
        telegram_sent_live=post_res.sent_live,
        post_url=post_res.post_url,
        telegram_error=post_res.telegram_error,
        job_post_preview=post_res.post_text,
        pq407_draft_preview=pq407_draft.draft_text,
        passport_ready=len(passport_bytes) > 0,
        source_mode=pq407_draft.source_mode,
    )
