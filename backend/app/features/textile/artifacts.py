from __future__ import annotations

import textwrap
from pathlib import Path
from typing import Any

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
from pypdf import PdfReader
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from app.core.config import get_settings
from app.features.textile.schemas import DashboardResponse, TextileArtifactResponse

# Dark-Editorial Slide Palette
BG_DARK = RGBColor(15, 23, 42)       # #0F172A
SURFACE = RGBColor(30, 41, 59)       # #1E293B
BORDER = RGBColor(51, 65, 85)        # #334155
INK_PRIMARY = RGBColor(248, 250, 252)
INK_MUTED = RGBColor(148, 163, 184)
EMERALD = RGBColor(16, 185, 129)
AMBER = RGBColor(245, 158, 11)
CRIMSON = RGBColor(239, 68, 68)
SKY = RGBColor(56, 189, 248)


def _norm_ascii_uz(text: str) -> str:
    return (
        text.replace("ʻ", "'")
        .replace("ʼ", "'")
        .replace("’", "'")
        .replace("‘", "'")
        .replace("—", "-")
        .replace("–", "-")
        .replace("→", "->")
        .replace("≥", ">=")
    )


def _set_bg(slide: Any) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = BG_DARK


def _add_card(
    slide: Any,
    left: float,
    top: float,
    width: float,
    height: float,
    fill_rgb: RGBColor = SURFACE,
) -> Any:
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE,
        Inches(left),
        Inches(top),
        Inches(width),
        Inches(height),
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_rgb
    shape.line.color.rgb = BORDER
    shape.line.width = Pt(1.0)
    return shape


def _add_text(
    slide: Any,
    left: float,
    top: float,
    width: float,
    height: float,
    text: str,
    size: int = 16,
    bold: bool = False,
    color: RGBColor = INK_PRIMARY,
    align: PP_ALIGN = PP_ALIGN.LEFT,
) -> Any:
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.name = "Calibri"
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def _add_header(slide: Any, kicker: str, title: str, slide_num: int, notes: str) -> None:
    _set_bg(slide)
    _add_text(slide, 0.65, 0.32, 9.0, 0.35, kicker.upper(), size=11, bold=True, color=EMERALD)
    _add_text(slide, 0.65, 0.62, 12.0, 0.65, title, size=32, bold=True, color=INK_PRIMARY)
    _add_text(
        slide,
        0.65,
        7.0,
        8.0,
        0.3,
        "Tekstil AI Operatsion Kopilot · Namangan → O'zbekiston",
        size=10,
        color=INK_MUTED,
    )
    _add_text(
        slide,
        11.2,
        7.0,
        1.5,
        0.3,
        f"{slide_num} / 10",
        size=10,
        bold=True,
        color=INK_MUTED,
        align=PP_ALIGN.RIGHT,
    )
    slide.notes_slide.notes_text_frame.text = notes


def generate_textile_pitch_deck(dash: DashboardResponse) -> TextileArtifactResponse:
    """Build a 10-slide dark-editorial PowerPoint pitch deck populated with live DB telemetry."""
    settings = get_settings()
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # Slide 1: Cover
    s1 = prs.slides.add_slide(blank)
    _set_bg(s1)
    _add_text(s1, 0.8, 1.35, 9.5, 0.4, "BIZNES TREK · ISHLAB CHIQARISH (TEKSTIL)", size=14, bold=True, color=EMERALD)
    _add_text(s1, 0.8, 1.85, 11.5, 1.5, "Tekstil AI Operatsion Kopilot", size=48, bold=True, color=INK_PRIMARY)
    _add_text(
        s1,
        0.8,
        3.2,
        10.5,
        1.1,
        "Namangan fabrikalarida kechikish, yashirin brak ('pripiska') va ishbay oylik kassa uzilishini 3-5 kun oldin ushlaydigan Neuro-Symbolic AI tizimi.",
        size=20,
        color=INK_MUTED,
    )
    _add_card(s1, 0.8, 4.9, 11.7, 1.3)
    _add_text(
        s1,
        1.1,
        5.15,
        11.1,
        0.8,
        f"Jonli Pilot: {dash.factory_name}  |  AI: {dash.runtime.gemini_model} + Python SMV Yadro  |  Offline Fallback: 100%",
        size=15,
        bold=True,
        color=SKY,
    )
    s1.notes_slide.notes_text_frame.text = "0:00-0:20: Salomlashish va 1 jumlali aniq qiymat taklifi."

    # Slide 2: Problem
    s2 = prs.slides.add_slide(blank)
    _add_header(
        s2,
        "01 · REAL MUAMMO",
        "Rahbar muammoni faqat fura kechikkan kuni biladi",
        2,
        "0:20-0:50: Trek egasi bilan tasdiqlangan real og'riq va puldagi zarar.",
    )
    kpis = [
        (f"${dash.kpi.total_money_at_risk_usd:,.0f}", "Hozirgi Money-at-Risk", CRIMSON),
        (f"{dash.kpi.total_pripiska_units} dona", "Yashirin brak / Pripiska", AMBER),
        (f"{dash.kpi.peak_cash_gap_uzs_mln:.1f} mln", "Oylik kassa uzilishi xavfi", SKY),
    ]
    for idx, (val, lbl, clr) in enumerate(kpis):
        x = 0.65 + idx * 4.1
        _add_card(s2, x, 1.65, 3.85, 2.2)
        _add_text(s2, x + 0.25, 1.95, 3.35, 0.9, val, size=38, bold=True, color=clr)
        _add_text(s2, x + 0.25, 2.95, 3.35, 0.6, lbl, size=15, color=INK_MUTED)
    _add_card(s2, 0.65, 4.25, 12.0, 2.25)
    _add_text(
        s2,
        0.95,
        4.55,
        11.4,
        1.7,
        "• Sexda ma'lumot daftar, Excel va Telegram guruhlarida tarqoq — og'ir ERP o'rnatishga qarshilik katta.\n"
        "• Brigadir kechikish va brakni oxirgi kungacha yashiradi ('pripiska'), OTK bilan balans tekshirilmaydi.\n"
        "• 2 overlokchi kelmasligi yoki zamok kechikishi eksport jarimasi va 15 kunlik oylik kassasini buzadi.",
        size=16,
        color=INK_PRIMARY,
    )

    # Slide 3: Why Now
    s3 = prs.slides.add_slide(blank)
    _add_header(
        s3,
        "02 · BOZOR BO'SHLIG'I",
        "Nega 1C va og'ir ERP sex ichida ishlamaydi?",
        3,
        "0:50-1:15: 1C/Excel vs Bizning Zero-Friction Kopilot taqqoslovi.",
    )
    _add_card(s3, 0.65, 1.65, 5.8, 4.9)
    _add_text(s3, 0.95, 1.95, 5.2, 0.5, "An'anaviy 1C / ERP / Excel", size=22, bold=True, color=CRIMSON)
    _add_text(
        s3,
        0.95,
        2.6,
        5.2,
        3.6,
        "• Sexda kompyuter yo'q — ma'lumot 3-5 kun kech tushadi.\n"
        "• Joriy etish 6 oy va $15,000+ xarajat.\n"
        "• Faqat o'tmishni qayd etadi, 5 kun oldin ogohlantirmaydi.\n"
        "• Brigadir uchun foydasiz — hisobot yozishga qarshilik bor.",
        size=15,
        color=INK_MUTED,
    )
    _add_card(s3, 6.85, 1.65, 5.8, 4.9)
    _add_text(s3, 7.15, 1.95, 5.2, 0.5, "Tekstil AI Operatsion Kopilot", size=22, bold=True, color=EMERALD)
    _add_text(
        s3,
        7.15,
        2.6,
        5.2,
        3.6,
        "• Telegram ovoz/matn yoki daftar rasmi — 0 o'qitish.\n"
        "• 1 haftada ishga tushadi ($99-$199/oy SaaS).\n"
        "• Bo'g'inlararo balans ('pripiska' detektori) + SMV prognoz.\n"
        "• Brigadirga avto-ishbay (sdelniy) hisob chiqarib beradi.",
        size=15,
        color=INK_PRIMARY,
    )

    # Slide 4: Solution Pillars
    s4 = prs.slides.add_slide(blank)
    _add_header(
        s4,
        "03 · YECHIM",
        "4 ta bog'langan modul — yagona operatsion zanjir",
        4,
        "1:15-1:45: 4 modul qanday bitta zanjirda ishlashi.",
    )
    pillars = [
        ("1. Zero-Friction Input", "Telegram ovoz/matn va daftar rasmini Gemini Namangan jargonidan JSON'ga o'giradi."),
        ("2. Balans & SMV Radar", "Bichish >= Tikish >= OTK >= Qadoqlash nazorati pripiskani ushlaydi; SMV kechikishni topadi."),
        ("3. What-If Qaror", "Overlok/smena/subpudrat ssenariylarini xarajat va jarima tejovi bilan solishtiradi."),
        ("4. Money-at-Risk", "FOB va CMT (davalcheskiy) buyurtmalar uchun aniq jarima va oylik kassa taqchilligi."),
    ]
    for idx, (pt, pd) in enumerate(pillars):
        x = 0.65 + (idx % 2) * 6.15
        y = 1.65 + (idx // 2) * 2.55
        _add_card(s4, x, y, 5.85, 2.25)
        _add_text(s4, x + 0.3, y + 0.25, 5.25, 0.45, pt, size=20, bold=True, color=SKY)
        _add_text(s4, x + 0.3, y + 0.85, 5.25, 1.2, pd, size=14, color=INK_PRIMARY)

    # Slide 5: Live Demo Proof (Auto-Populated from SQLite!)
    s5 = prs.slides.add_slide(blank)
    _add_header(
        s5,
        "04 · JONLI TIZIM MA'LUMOTLARI",
        f"{dash.factory_name}: Hozirgi Buyurtmalar Svetofori",
        5,
        "1:45-2:45: Jonli Split-Screen Demo — Brigadir xabari -> Pripiska -> What-If yechimi.",
    )
    top_orders = sorted(dash.orders, key=lambda o: -o.money_at_risk_usd)[:4]
    for idx, order in enumerate(top_orders):
        y = 1.6 + idx * 1.28
        clr = CRIMSON if order.status == "RED" else (AMBER if order.status == "YELLOW" else EMERALD)
        _add_card(s5, 0.65, y, 12.0, 1.1)
        _add_text(s5, 0.9, y + 0.18, 2.1, 0.4, f"[{order.status}] {order.order_id}", size=16, bold=True, color=clr)
        _add_text(s5, 3.1, y + 0.18, 4.5, 0.4, f"{order.product_name} ({order.business_model})", size=15, bold=True)
        _add_text(
            s5,
            7.7,
            y + 0.18,
            4.7,
            0.4,
            f"Kechikish: {order.projected_delay_days} kun  |  Risk: ${order.money_at_risk_usd:,.0f}",
            size=15,
            bold=True,
            color=clr,
            align=PP_ALIGN.RIGHT,
        )
        _add_text(
            s5,
            0.9,
            y + 0.62,
            11.4,
            0.35,
            f"{order.line_id} · SMV {order.smv_minutes} daq · Pripiska farqi: {order.balance_discrepancy_qty} dona · {order.blocker_reason or 'Barqaror'}",
            size=12,
            color=INK_MUTED,
        )

    # Slide 6: Neuro-Symbolic Architecture
    s6 = prs.slides.add_slide(blank)
    _add_header(
        s6,
        "05 · ARXITEKTURA (0% GALLYUTSINATSIYA)",
        "Neuro-Symbolic AI + Deterministik Python Yadro",
        6,
        "2:45-3:15: Nega bizning AI raqamlarda hech qachon adashmaydi.",
    )
    stages = [
        ("1. Brigadir Input", "Telegram ovoz/matn,\ndaftar rasmi (base64),\nSplit-Screen UI"),
        ("2. Gemini Multimodal", f"{dash.runtime.gemini_model}\nJargon -> Pydantic JSON\nTimeout <= 6s + Kesh"),
        ("3. Python SMV Yadro", "Balans/Pripiska,\nSMV kechikish,\nMoney-at-Risk (<25ms)"),
        ("4. Rahbar Qarori", "3 ta narxlangan\nWhat-If ssenariy +\nDEMO_FALLBACK=1"),
    ]
    for idx, (st, sd) in enumerate(stages):
        x = 0.65 + idx * 3.08
        _add_card(s6, x, 2.0, 2.8, 3.8)
        _add_text(s6, x + 0.2, 2.3, 2.4, 0.6, st, size=18, bold=True, color=EMERALD if idx == 2 else SKY)
        _add_text(s6, x + 0.2, 3.15, 2.4, 2.2, sd, size=14, color=INK_PRIMARY)

    # Slide 7: Live Runtime Telemetry
    s7 = prs.slides.add_slide(blank)
    _add_header(
        s7,
        "06 · ISHONCHLILIK VA TELEMETRIYA",
        "Jonli tizim ko'rsatkichlari va oflayn kafolat",
        7,
        "3:15-3:35: Tezlik, SQLite WAL va internet uzilganda ishlash kafolati.",
    )
    t_cards = [
        (f"{dash.kpi.total_orders} ta", "Faol Namangan buyurtmalari", SKY),
        (f"SQLite {dash.runtime.db_mode}", "Lokal javob tezligi < 25ms", EMERALD),
        ("100% Oflayn", "SHA-256 Kesh + DEMO_FALLBACK=1", AMBER),
    ]
    for idx, (v, l, c) in enumerate(t_cards):
        x = 0.65 + idx * 4.1
        _add_card(s7, x, 1.85, 3.85, 2.4)
        _add_text(s7, x + 0.25, 2.25, 3.35, 0.85, v, size=34, bold=True, color=c)
        _add_text(s7, x + 0.25, 3.2, 3.35, 0.6, l, size=15, color=INK_MUTED)
    _add_card(s7, 0.65, 4.65, 12.0, 1.85)
    _add_text(
        s7,
        0.95,
        4.95,
        11.4,
        1.25,
        f"Aniqlangan faol balans/to'siq signallari: {len(dash.balance_alerts)} ta  |  "
        f"Kadr samaradorligi: {dash.kpi.overall_efficiency_pct}%  |  "
        f"Tasdiqlangan subpudrat hamkorlar: {len(dash.subcontractors)} ta",
        size=16,
        bold=True,
        color=INK_PRIMARY,
    )

    # Slide 8: Scaling Roadmap (Cluster-Subcontractor Fixed!)
    s8 = prs.slides.add_slide(blank)
    _add_header(
        s8,
        "07 · KENGAYISH XARITASI",
        "Namangan pilotidan Butun O'zbekiston tarmog'igacha",
        8,
        "3:35-4:10: Klaster-Subpudrat yopiq kooperatsiyasi (tijorat siri himoyalangan!).",
    )
    phases = [
        ("1-bosqich · 1-3 oy", "Namangan Piloti", "5-10 ta o'rta tikuv-trikotaj sexida (50-300 xodim) joriy etish. Kechikish va brakni 20-30% ga qisqartirish."),
        ("2-bosqich · 4-8 oy", "Klaster-Subpudrat Radari", "Yirik eksport klasteri va uning o'zi tanlagan 10-30 ta subpudrat sexi o'rtasida yopiq buyurtma va sifat nazorati."),
        ("3-bosqich · 9-18 oy", "Respublika SaaS + 1C", "Andijon, Farg'ona, Toshkent, Buxoro va Samarqand tekstil markazlariga oylik obuna + 1C integratsiyasi."),
    ]
    for idx, (tm, tt, td) in enumerate(phases):
        x = 0.65 + idx * 4.1
        _add_card(s8, x, 1.75, 3.85, 4.7)
        _add_text(s8, x + 0.25, 2.05, 3.35, 0.4, tm, size=13, bold=True, color=EMERALD)
        _add_text(s8, x + 0.25, 2.55, 3.35, 0.65, tt, size=21, bold=True, color=INK_PRIMARY)
        _add_text(s8, x + 0.25, 3.35, 3.35, 2.8, td, size=14, color=INK_MUTED)

    # Slide 9: Monetization & Unit Economics
    s9 = prs.slides.add_slide(blank)
    _add_header(
        s9,
        "08 · BIZNES MODEL VA ROI",
        "Aniq SaaS narx modeli: 1 ta jarima = 5 yillik obuna",
        9,
        "4:10-4:35: O'rta sex va klaster tariflari, tez oqlash (ROI).",
    )
    _add_card(s9, 0.65, 1.75, 5.8, 4.6)
    _add_text(s9, 0.95, 2.1, 5.2, 0.5, "O'rta Tikuv Sexi (50-300 xodim)", size=20, bold=True, color=SKY)
    _add_text(s9, 0.95, 2.8, 5.2, 0.9, "$99 - $199 / oy", size=40, bold=True, color=EMERALD)
    _add_text(
        s9,
        0.95,
        3.9,
        5.2,
        2.0,
        "• Cheksiz Telegram ovoz/matn/daftar hisobotlari\n"
        "• Pripiska/Balans detektori + SMV kechikish radari\n"
        "• 1 ta eksport jarimasidan ($1,400+) saqlanish 1 yillik obunani 6x oqlaydi.",
        size=14,
        color=INK_PRIMARY,
    )
    _add_card(s9, 6.85, 1.75, 5.8, 4.6)
    _add_text(s9, 7.15, 2.1, 5.2, 0.5, "Klaster - Subpudrat (Korporativ)", size=20, bold=True, color=AMBER)
    _add_text(s9, 7.15, 2.8, 5.2, 0.9, "$490 - $900 / oy", size=40, bold=True, color=AMBER)
    _add_text(
        s9,
        7.15,
        3.9,
        5.2,
        2.0,
        "• Klaster + 20 tagacha tasdiqlangan subpudrat sex nazorati\n"
        "• Yopiq ma'lumot izolyatsiyasi (raqobatchiga ko'rinmaydi)\n"
        "• 1C / buxgalteriya avtomatik eksporti.",
        size=14,
        color=INK_PRIMARY,
    )

    # Slide 10: Team & CTA
    s10 = prs.slides.add_slide(blank)
    _add_header(
        s10,
        "09 · JAMOA VA KEYINGI QADAM",
        "1 hafta ichida Namangan fabrikasida pilotga tayyormiz",
        10,
        "4:35-5:00: Jamoa, trek egasi bilan pilot rejasi va Q&A ga o'tish.",
    )
    _add_card(s10, 0.65, 1.85, 5.8, 3.0)
    _add_text(s10, 0.95, 2.15, 5.2, 0.5, "Dasturchi 1 — Backend, AI & Data Lead", size=19, bold=True, color=SKY)
    _add_text(
        s10,
        0.95,
        2.8,
        5.2,
        1.7,
        "FastAPI Async, Deterministik SMV/Balans yadrosi, Gemini Multimodal parser, SQLite WAL & Resilience.",
        size=15,
        color=INK_MUTED,
    )
    _add_card(s10, 6.85, 1.85, 5.8, 3.0)
    _add_text(s10, 7.15, 2.15, 5.2, 0.5, "Dasturchi 2 — Frontend, UX & Demo Lead", size=19, bold=True, color=EMERALD)
    _add_text(
        s10,
        7.15,
        2.8,
        5.2,
        1.7,
        "React 19 Split-Screen UI, Brigadir Telegram Simulyatori, 30 kunlik Kassa vizualizatsiyasi va What-If UX.",
        size=15,
        color=INK_MUTED,
    )
    _add_card(s10, 0.65, 5.2, 12.0, 1.35)
    _add_text(
        s10,
        0.95,
        5.55,
        11.4,
        0.7,
        "Keyingi 7 kun: Namangan pilot sexiga Telegram botni ulash -> 30 kunlik real ma'lumotlarda 25% kechikish qisqarishini isbotlash.",
        size=16,
        bold=True,
        color=INK_PRIMARY,
    )

    out_path: Path = settings.artifacts_dir / "tekstil_ai_pitch_deck.pptx"
    prs.save(str(out_path))
    return TextileArtifactResponse(
        file_path=str(out_path),
        download_url="/api/textile/artifacts/pitch-deck",
        item_count=len(prs.slides),
        orders_covered=len(dash.orders),
    )


def generate_textile_pdf_report(dash: DashboardResponse) -> TextileArtifactResponse:
    """Generate a clean executive PDF operations report from live textile SQLite state."""
    settings = get_settings()
    out_path: Path = settings.artifacts_dir / "tekstil_ai_report.pdf"
    c = canvas.Canvas(str(out_path), pagesize=A4)
    _w, h = A4

    y = h - 20 * mm
    c.setFont("Helvetica-Bold", 15)
    c.drawString(18 * mm, y, _norm_ascii_uz(f"{dash.factory_name} - Operatsion AI Hisoboti"))
    y -= 7 * mm

    c.setFont("Helvetica", 9.5)
    c.drawString(
        18 * mm,
        y,
        _norm_ascii_uz(
            f"Jami buyurtma: {dash.kpi.total_orders} | Qizil: {dash.kpi.red_count} | "
            f"Money-at-Risk: ${dash.kpi.total_money_at_risk_usd:,.0f} | "
            f"Pripiska farqi: {dash.kpi.total_pripiska_units} dona | "
            f"Kassa uzilishi: {dash.kpi.peak_cash_gap_uzs_mln:.1f} mln UZS"
        ),
    )
    y -= 9 * mm

    c.setFont("Helvetica-Bold", 11)
    c.drawString(18 * mm, y, "1. Buyurtmalar Svetofori va SMV Kechikish Radari")
    y -= 6 * mm
    for order in dash.orders:
        if y < 32 * mm:
            c.showPage()
            y = h - 20 * mm
        c.setFont("Helvetica-Bold", 9.5)
        c.drawString(
            18 * mm,
            y,
            _norm_ascii_uz(
                f"[{order.status}] {order.order_id} - {order.product_name[:46]} "
                f"({order.business_model}, {order.line_id})"
            ),
        )
        y -= 4.5 * mm
        c.setFont("Helvetica", 8.5)
        c.drawString(
            22 * mm,
            y,
            _norm_ascii_uz(
                f"Bichish:{order.cut_qty} Tikish:{order.sewn_qty} OTK:{order.qc_passed_qty} "
                f"Brak:{order.defect_qty} Qadoq:{order.packed_qty} | SMV:{order.smv_minutes}m | "
                f"Kechikish:{order.projected_delay_days} kun | Risk:${order.money_at_risk_usd:,.0f}"
            ),
        )
        y -= 5.5 * mm

    y -= 3 * mm
    if y < 50 * mm:
        c.showPage()
        y = h - 20 * mm
    c.setFont("Helvetica-Bold", 11)
    c.drawString(18 * mm, y, "2. Bo'g'inlararo Balans va Pripiska Ogohlantirishlari")
    y -= 6 * mm
    c.setFont("Helvetica", 8.5)
    for alert in dash.balance_alerts[:6]:
        for wrapped in textwrap.wrap(_norm_ascii_uz(f"- [{alert.severity}] {alert.message_uz}"), width=98):
            if y < 22 * mm:
                c.showPage()
                y = h - 20 * mm
                c.setFont("Helvetica", 8.5)
            c.drawString(20 * mm, y, wrapped)
            y -= 4.5 * mm
        y -= 1.5 * mm

    c.save()
    pages = len(PdfReader(str(out_path)).pages)
    return TextileArtifactResponse(
        file_path=str(out_path),
        download_url="/api/textile/artifacts/report-pdf",
        item_count=pages,
        orders_covered=len(dash.orders),
    )
