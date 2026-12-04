from __future__ import annotations

import io
import textwrap
from typing import Any

from google import genai
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from app.core.config import get_settings
from app.core.resilience import DeterministicResilienceEngine
from app.features.opportunities.data import (
    DEFAULT_SKILL_PENALTY_PCT,
    DEMO_GRANTS,
    SKILL_LABELS,
    SKILL_PENALTY_PCT,
    build_fallback_grant_draft,
    build_fallback_job_post,
)
from app.features.opportunities.schemas import (
    BuyerBriefResponse,
    GrantDraftRequest,
    GrantDraftResponse,
    GrantsResponse,
    JobPostRequest,
    JobPostResponse,
    LangCode,
    LocalizedText,
    SkillGapItem,
    SkillsGapResponse,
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


class _GeneratedCopy(BaseModel):
    text: str = Field(..., min_length=20, max_length=1500)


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
    if skill_code in SKILL_LABELS:
        return SKILL_LABELS[skill_code]
    short_uz = fallback_uz.split(" (")[0].strip() or skill_code
    return LocalizedText(uz=short_uz, ru=short_uz, en=short_uz)


def get_skills_gap() -> SkillsGapResponse:
    """Calculate staffing deficit and daily loss strictly from textile_skills & textile_orders."""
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
        # Scale capacity loss across affected production lines using avg_line_capacity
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
        factory_name=FACTORY_NAME,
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

    res, source_mode, _ = engine.execute_with_fallback(
        namespace=namespace,
        payload=cache_key,
        live_fn=_live if settings.gemini_api_key else None,
        fallback_fn=lambda: {"text": fallback_text},
    )
    return str(res["text"]).strip(), source_mode  # type: ignore[return-value]


def generate_job_post(req: JobPostRequest) -> JobPostResponse:
    """Create a concise, localized hiring post for an understaffed textile role."""
    _, raw_skills = _load_orders_and_skills()
    normalized = req.skill.strip().lower()
    matched = next(
        (
            r
            for r in raw_skills
            if str(r["skill_code"]).lower() == normalized
            or normalized in str(r["skill_label_uz"]).lower()
        ),
        None,
    )
    if matched is None:
        raise KeyError(f"Kasb topilmadi: {req.skill}")

    code = str(matched["skill_code"])
    missing = max(1, int(matched["required_count"]) - int(matched["present_count"]))
    loc_label = _skill_localized_label(code, str(matched["skill_label_uz"]))
    label_in_lang = getattr(loc_label, req.lang)

    fallback_text = build_fallback_job_post(
        skill_label=label_in_lang,
        missing_count=missing,
        factory_name=FACTORY_NAME,
        lang=req.lang,
    )
    prompt = (
        f"Write a short, practical factory recruitment post in language '{req.lang}' "
        f"for {missing} open role(s) of '{label_in_lang}' at {FACTORY_NAME}, Namangan. "
        "Keep it under 60 words, clear for garment workers, no emojis, plain bullet style."
    )
    text, source_mode = _generate_text_with_fallback(
        namespace="opportunities-job-post",
        cache_key=f"{code}:{missing}:{req.lang}",
        prompt=prompt,
        fallback_text=fallback_text,
    )
    return JobPostResponse(
        skill=code,
        lang=req.lang,
        missing_count=missing,
        post_text=text,
        source_mode=source_mode,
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


def get_buyer_brief() -> BuyerBriefResponse:
    """Build real-data metrics and factual English outreach letter for foreign buyers."""
    (
        daily_capacity,
        active_orders,
        on_time_pct,
        present_workers,
        required_workers,
        orders,
    ) = _compute_factory_facts()

    sample_lines = ", ".join(
        dict.fromkeys(o.product_name.split(" (")[0] for o in orders[:4])
    )
    letter_en = (
        f"Subject: Knitwear Production Capacity Available — {FACTORY_NAME} (Namangan)\n\n"
        "Dear Sourcing Team,\n\n"
        f"We are {FACTORY_NAME}, a knitwear garment manufacturer in Namangan running "
        f"{active_orders} active production orders ({len(orders)} dedicated lines).\n\n"
        "Live Operational Snapshot (verified from our shop-floor tracker):\n"
        f"• Current Daily Sewing Output Capacity: {daily_capacity:,} pcs/day\n"
        f"• Active Workforce on Floor: {present_workers} / {required_workers} specialists\n"
        f"• Orders Currently On-Schedule (GREEN status): {on_time_pct:.1f}%\n"
        f"• Core Line Portfolio: {sample_lines}\n\n"
        "Our technical factory passport PDF is attached for your review. "
        "Please let us know if you would like to schedule a sample batch or line walkthrough.\n\n"
        f"Best regards,\nManagement Team — {FACTORY_NAME}"
    )

    return BuyerBriefResponse(
        factory_name=FACTORY_NAME,
        total_daily_capacity_units=daily_capacity,
        active_orders_count=active_orders,
        on_time_pct=on_time_pct,
        total_present_workers=present_workers,
        total_required_workers=required_workers,
        buyer_letter_en=letter_en,
    )


def build_factory_passport_pdf(lang: LangCode = "en") -> bytes:
    """Render a 1-page editorial PDF Factory Passport using real SQLite numbers."""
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
            "subtitle": "Knitwear Garment Manufacturing · Namangan, Uzbekistan",
            "summary_heading": "1. Verified Production Snapshot",
            "cap_label": "Daily Output Capacity",
            "cap_val": f"{daily_capacity:,} pcs/day",
            "orders_label": "Active Orders",
            "orders_val": f"{active_orders} ({fob_count} FOB / {cmt_count} CMT)",
            "ontime_label": "On-Schedule Share (GREEN)",
            "ontime_val": f"{on_time_pct:.1f}%",
            "staff_label": "Active Workforce",
            "staff_val": f"{present_workers} / {required_workers} specialists",
            "overview_heading": "2. Operational Overview",
            "overview": (
                f"{FACTORY_NAME} currently manages {active_orders} production orders totaling "
                f"{total_qty:,} garments ({packed_qty:,} pcs already QC-passed and packed). "
                "Production stages (Cut -> Sew -> QC -> Pack) are tracked live per line."
            ),
            "lines_heading": "3. Active Product Lines (SQLite Snapshot)",
            "col_order": "Order / Line",
            "col_product": "Garment",
            "col_qty": "Volume",
            "col_cap": "Capacity",
            "footer": f"Generated strictly from live shop-floor database · {FACTORY_NAME}",
        },
        "uz": {
            "kicker": "FABRIKA PASPORTI · BAZADAGI JONLI RAQAMLAR",
            "subtitle": "Trikotaj kiyimlar ishlab chiqarish · Namangan, O'zbekiston",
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
                f"{FACTORY_NAME} ayni damda jami {total_qty:,} dona hajmdagi {active_orders} ta "
                f"buyurtma ustida ishlamoqda ({packed_qty:,} dona qadoqlashdan o'tgan). "
                "Har bir patok kesishdan qadoqlashgacha jonli nazoratda."
            ),
            "lines_heading": "3. Faol buyurtma va patoklar",
            "col_order": "Buyurtma / Patok",
            "col_product": "Mahsulot",
            "col_qty": "Hajm",
            "col_cap": "Quvvat",
            "footer": f"Ma'lumotlar to'g'ridan-to'g'ri ishlab chiqarish bazasidan olindi · {FACTORY_NAME}",
        },
        "ru": {
            "kicker": "ПАСПОРТ ФАБРИКИ · АКТУАЛЬНЫЕ ДАННЫЕ БАЗЫ",
            "subtitle": "Трикотажное швейное производство · Наманган, Узбекистан",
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
                f"{FACTORY_NAME} ведёт {active_orders} активных заказа общим объёмом "
                f"{total_qty:,} изделий ({packed_qty:,} шт. уже упаковано после ОТК). "
                "Учёт ведётся в реальном времени по всем этапам пошива."
            ),
            "lines_heading": "3. Активные линии и ассортимент",
            "col_order": "Заказ / Линия",
            "col_product": "Изделие",
            "col_qty": "Объём",
            "col_cap": "Мощность",
            "footer": f"Сформировано строго по данным живой базы цеха · {FACTORY_NAME}",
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

    # Header band
    c.setFillColor(emerald)
    c.setFont(font_bold, 8.5)
    c.drawString(margin_x, h - 18 * mm, _norm_uz(copy["kicker"]))

    c.setFillColor(ink)
    c.setFont(font_bold, 18)
    c.drawString(margin_x, h - 26 * mm, _norm_uz(FACTORY_NAME))

    c.setFillColor(muted)
    c.setFont(font_reg, 9.5)
    c.drawString(margin_x, h - 32 * mm, _norm_uz(copy["subtitle"]))

    c.setStrokeColor(emerald)
    c.setLineWidth(1.6)
    c.line(margin_x, h - 35 * mm, w - margin_x, h - 35 * mm)

    # Section 1: 2x2 Metrics Grid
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

    # Section 2: Short Overview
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

    # Section 3: Compact Live Orders Table (single page)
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
        c.drawString(margin_x + 2 * mm, y, _norm_uz(f"{order.order_id} · {order.line_id}"))
        c.drawString(margin_x + 42 * mm, y, _norm_uz(order.product_name[:34]))
        c.drawString(margin_x + 114 * mm, y, f"{order.total_qty:,}")
        c.drawString(margin_x + 144 * mm, y, f"{order.daily_capacity_qty}/d")
        c.line(margin_x, y - 2.2 * mm, w - margin_x, y - 2.2 * mm)
        y -= 6.5 * mm

    # Footer
    c.setFillColor(muted)
    c.setFont(font_reg, 8)
    c.drawString(margin_x, 15 * mm, _norm_uz(copy["footer"]))

    c.showPage()
    c.save()
    return buf.getvalue()


def list_grants() -> GrantsResponse:
    """Return grant/program template cards with explicit is_demo verification tags."""
    return GrantsResponse(grants=DEMO_GRANTS)


def generate_grant_draft(req: GrantDraftRequest) -> GrantDraftResponse:
    """Build a short grant rationale strictly from SQLite factory capacity & workforce stats."""
    grant = next((g for g in DEMO_GRANTS if g.grant_id == req.grant_id), None)
    if grant is None:
        raise KeyError(f"Grant topilmadi: {req.grant_id}")

    (
        daily_capacity,
        active_orders,
        _,
        present_workers,
        required_workers,
        _,
    ) = _compute_factory_facts()
    missing_workers = max(0, required_workers - present_workers)
    grant_title = getattr(grant.title, req.lang)

    fallback_text = build_fallback_grant_draft(
        grant_title=grant_title,
        factory_name=FACTORY_NAME,
        daily_capacity_units=daily_capacity,
        active_orders_count=active_orders,
        present_workers=present_workers,
        required_workers=required_workers,
        missing_workers=missing_workers,
        lang=req.lang,
    )
    prompt = (
        f"Draft a concise grant application rationale in language '{req.lang}' for '{grant_title}'. "
        f"Use ONLY these verified factory figures: Factory={FACTORY_NAME}, "
        f"Capacity={daily_capacity} pcs/day, Active Orders={active_orders}, "
        f"Workforce={present_workers}/{required_workers} ({missing_workers} missing). "
        "Keep it under 90 words, clear and practical."
    )
    text, source_mode = _generate_text_with_fallback(
        namespace="opportunities-grant-draft",
        cache_key=f"{grant.grant_id}:{req.lang}:{daily_capacity}:{missing_workers}",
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
