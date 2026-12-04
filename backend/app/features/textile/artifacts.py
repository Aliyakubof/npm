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
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from app.core.config import get_settings
from app.features.textile.schemas import DashboardResponse, TextileArtifactResponse

BG_DARK = RGBColor(15, 23, 42)
SURFACE = RGBColor(30, 41, 59)
BORDER = RGBColor(51, 65, 85)
INK_PRIMARY = RGBColor(248, 250, 252)
INK_MUTED = RGBColor(148, 163, 184)
EMERALD = RGBColor(16, 185, 129)
AMBER = RGBColor(245, 158, 11)
CRIMSON = RGBColor(239, 68, 68)
SKY = RGBColor(56, 189, 248)

PDF_NAVY = colors.HexColor("#1B365D")
PDF_TERRACOTTA = colors.HexColor("#C85A17")
PDF_INK = colors.HexColor("#1E293B")
PDF_MUTED = colors.HexColor("#64748B")
PDF_BG = colors.HexColor("#F1F5F9")
PDF_RED = colors.HexColor("#DC2626")
PDF_AMBER = colors.HexColor("#D97706")
PDF_GREEN = colors.HexColor("#059669")


def _norm_uz(text: str) -> str:
    return (
        text.replace("ʻ", "'")
        .replace("ʼ", "'")
        .replace("’", "'")
        .replace("‘", "'")
    )


def _resolve_pdf_fonts() -> tuple[str, str]:
    """Use Windows Segoe UI TTF when available for crisp Uzbek rendering, else Helvetica."""
    reg = Path(r"C:\Windows\Fonts\segoeui.ttf")
    bold = Path(r"C:\Windows\Fonts\segoeuib.ttf")
    if reg.exists() and bold.exists():
        if "SegoeUI" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("SegoeUI", str(reg)))
        if "SegoeUI-Bold" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("SegoeUI-Bold", str(bold)))
        return "SegoeUI", "SegoeUI-Bold"
    return "Helvetica", "Helvetica-Bold"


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


def _add_header(
    slide: Any,
    factory_name: str,
    kicker: str,
    title: str,
    slide_num: int,
    notes: str,
) -> None:
    _set_bg(slide)
    _add_text(slide, 0.65, 0.32, 9.0, 0.35, kicker.upper(), size=11, bold=True, color=EMERALD)
    _add_text(slide, 0.65, 0.62, 12.0, 0.65, title, size=31, bold=True, color=INK_PRIMARY)
    _add_text(
        slide,
        0.65,
        7.0,
        8.5,
        0.3,
        f"Tekstil Yordamchi · {factory_name}",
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


def generate_textile_pitch_deck(
    dash: DashboardResponse,
    bot_username: str | None = None,
) -> TextileArtifactResponse:
    """Build a 10-slide Uzbek presentation strictly from live SQLite factory data."""
    settings = get_settings()
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    bot_tag = f"  |  Telegram Bot: @{bot_username}" if bot_username else ""

    # Slide 1: Cover
    s1 = prs.slides.add_slide(blank)
    _set_bg(s1)
    _add_text(s1, 0.8, 1.3, 9.5, 0.4, "TIKUV FABRIKASI OPERATSION HISOBOTI", size=14, bold=True, color=EMERALD)
    _add_text(s1, 0.8, 1.85, 11.5, 1.4, "Tekstil Yordamchi", size=50, bold=True, color=INK_PRIMARY)
    _add_text(
        s1,
        0.8,
        3.2,
        10.8,
        1.1,
        "Tikuv sehidagi hisob farqlari, yashirin brak va muddat kechikishini darhol ko'rsatuvchi jonli boshqaruv tizimi.",
        size=22,
        color=INK_MUTED,
    )
    _add_card(s1, 0.8, 4.95, 11.7, 1.25)
    _add_text(
        s1,
        1.1,
        5.22,
        11.1,
        0.75,
        f"Korxona: {dash.factory_name}  |  Buyurtmalar: {dash.kpi.total_orders} ta{bot_tag}",
        size=16,
        bold=True,
        color=SKY,
    )
    s1.notes_slide.notes_text_frame.text = "Korxona bo'yicha asosiy ko'rsatkichlar."

    # Slide 2: Core problems solved
    s2 = prs.slides.add_slide(blank)
    _add_header(
        s2,
        dash.factory_name,
        "01 · NAZORAT YO'NALISHLARI",
        "Tikuv sehlarida har kuni kuzatiladigan asosiy yo'qotishlar",
        2,
        "Asosiy nazorat nuqtalari.",
    )
    real_problems = [
        ("1. Bosqichlar farqi", "Tikuvchilar yozgan son bilan OTK va brak yig'indisi o'rtasidagi farqni tutish.", CRIMSON),
        ("2. Xomashyo to'sig'i", "Zamok, birka, tugma yoki mato kechikishini o'z vaqtida ko'rish.", AMBER),
        ("3. Xodim yetishmovchiligi", "Overlok va raspashivka ustalari kelmaganda muddatga ta'sirini hisoblash.", CRIMSON),
        ("4. Qadoqlash navbati", "OTKdan o'tgan kiyimlar dazmol va qadoqlashda yig'ilib qolishini aniqlash.", SKY),
        ("5. Kassa oqimi", "Kechikish sababli haftalik to'lovlarda yuzaga keladigan kassa taqchilligini ko'rish.", AMBER),
    ]
    for idx, (pt, pd, clr) in enumerate(real_problems[:3]):
        x = 0.65 + idx * 4.1
        _add_card(s2, x, 1.6, 3.85, 2.25)
        _add_text(s2, x + 0.25, 1.85, 3.35, 0.45, pt, size=19, bold=True, color=clr)
        _add_text(s2, x + 0.25, 2.42, 3.35, 1.2, pd, size=14, color=INK_PRIMARY)
    for idx, (pt, pd, clr) in enumerate(real_problems[3:]):
        x = 0.65 + idx * 6.15
        _add_card(s2, x, 4.15, 5.85, 2.25)
        _add_text(s2, x + 0.3, 4.4, 5.25, 0.45, pt, size=19, bold=True, color=clr)
        _add_text(s2, x + 0.3, 4.95, 5.25, 1.2, pd, size=15, color=INK_PRIMARY)

    # Slide 3: Balance logic
    s3 = prs.slides.add_slide(blank)
    _add_header(
        s3,
        dash.factory_name,
        "02 · HISOB-KITOB TARTIBI",
        "Bichish -> Tikish -> OTK + Brak -> Qadoqlash zanjiri",
        3,
        "Bosqichlararo nazorat.",
    )
    pairs = [
        ("Bosqichlar balansi", "Har bir buyurtma uchun tikilgan va OTKdan o'tgan sonlar solishtiriladi."),
        ("Material va furnitura xabari", "Brigadir Telegramdan yozishi bilan rahbar darrov ko'radi."),
        ("SMV bo'yicha muddat", "Modelning daqiqa normasi (SMV) va mavjud tikuvchilar sonidan muddat chiqadi."),
        ("Qadoqlash holati", "Tayyor mahsulot qadoqdan o'tmay qolsa ogohlantirish chiqadi."),
        ("Moliyaviy xavf hisobi", "Kechikish jarimasi va brak zarari joriy kurs bo'yicha hisoblanadi."),
    ]
    for idx, (prob, sol) in enumerate(pairs):
        y = 1.55 + idx * 1.03
        _add_card(s3, 0.65, y, 5.4, 0.88)
        _add_text(s3, 0.85, y + 0.22, 5.0, 0.5, prob, size=13, bold=True, color=AMBER)
        _add_card(s3, 6.25, y, 6.4, 0.88)
        _add_text(s3, 6.45, y + 0.18, 6.0, 0.58, sol, size=13, color=INK_PRIMARY)

    # Slide 4: Workflow
    s4 = prs.slides.add_slide(blank)
    _add_header(
        s4,
        dash.factory_name,
        "03 · ISHLASH TARTIBI",
        "Sehdan rahbargacha 3 ta qadam",
        4,
        "Telegram va veb-panel bog'lanishi.",
    )
    bot_ref = f"@{bot_username}" if bot_username else "Telegram bot"
    steps_3 = [
        ("1-QADAM", "Brigadir Telegramda yuboradi", f"Matn, diktovka yoki daftar rasmini {bot_ref} ga yuboradi.\n\nTizim natijani saqlaydi.", SKY),
        ("2-QADAM", "Tizim holatni tekshiradi", "AI matn/rasmdan raqamlarni ajratadi, Python formulalari esa kechikish va farqni hisoblaydi.", AMBER),
        ("3-QADAM", "Rahbar qaror qabul qiladi", "Rahbar panelida muammo va 3 ta yechim ko'rinadi; tasdiqlansa menejerlarga xabar boradi.", EMERALD),
    ]
    for idx, (tag, title_s, body_s, clr) in enumerate(steps_3):
        x = 0.65 + idx * 4.1
        _add_card(s4, x, 1.7, 3.85, 4.8)
        _add_text(s4, x + 0.25, 1.95, 3.35, 0.35, tag, size=12, bold=True, color=clr)
        _add_text(s4, x + 0.25, 2.38, 3.35, 0.65, title_s, size=20, bold=True, color=INK_PRIMARY)
        _add_text(s4, x + 0.25, 3.2, 3.35, 3.1, body_s, size=14, color=INK_MUTED)

    # Slide 5: Live Orders
    s5 = prs.slides.add_slide(blank)
    _add_header(
        s5,
        dash.factory_name,
        "04 · JORIY BUYURTMALAR",
        f"{dash.factory_name}: Haqiqiy buyurtmalar holati",
        5,
        "Bazadagi joriy buyurtmalar.",
    )
    top_orders = sorted(dash.orders, key=lambda o: -o.money_at_risk_usd)[:4]
    if not top_orders:
        _add_card(s5, 0.65, 2.2, 12.0, 2.2)
        _add_text(
            s5,
            1.0,
            2.95,
            11.3,
            0.8,
            "Hozircha bazaga faol buyurtma kiritilmagan. Boshqaruv panelidan haqiqiy buyurtma qo'shing.",
            size=18,
            bold=True,
            color=INK_MUTED,
            align=PP_ALIGN.CENTER,
        )
    else:
        for idx, order in enumerate(top_orders):
            y = 1.6 + idx * 1.28
            clr = CRIMSON if order.status == "RED" else (AMBER if order.status == "YELLOW" else EMERALD)
            st_uz = "XAVFLI" if order.status == "RED" else ("DIQQAT" if order.status == "YELLOW" else "JOYIDA")
            _add_card(s5, 0.65, y, 12.0, 1.1)
            _add_text(s5, 0.9, y + 0.18, 2.5, 0.4, f"[{st_uz}] {order.order_id}", size=16, bold=True, color=clr)
            _add_text(s5, 3.4, y + 0.18, 4.4, 0.4, order.product_name, size=15, bold=True)
            _add_text(
                s5,
                7.8,
                y + 0.18,
                4.6,
                0.4,
                f"Kechikish: {order.projected_delay_days} kun  |  Xavf: ${order.money_at_risk_usd:,.0f}",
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
                f"{order.line_id} · SMV: {order.smv_minutes} daq · Farq: {order.balance_discrepancy_qty} ta · {order.blocker_reason or 'Ish maromida'}",
                size=12,
                color=INK_MUTED,
            )

    # Slide 6: Architecture
    s6 = prs.slides.add_slide(blank)
    _add_header(
        s6,
        dash.factory_name,
        "05 · ARXITEKTURA",
        "AI o'qiydi, barcha hisob-kitobni aniq formula bajaradi",
        6,
        "Deterministik hisob-kitob va AI ajratmasi.",
    )
    stages = [
        ("1. Kirish", "Telegram bot yoki\nveb-panel orqali\nhisobot yuboriladi"),
        ("2. AI ajratma", "Gemini matn va\nrasmdan aniq sonlarni\najratib beradi"),
        ("3. Aniq formula", "Python formulalari\nkechikish, farq va\npulni aniq sanaydi"),
        ("4. Himoya", "Menejer sessiyasi va\nTelegram tasdiq kodi\nbilan himoyalangan"),
    ]
    for idx, (st, sd) in enumerate(stages):
        x = 0.65 + idx * 3.08
        _add_card(s6, x, 2.0, 2.8, 3.8)
        _add_text(s6, x + 0.2, 2.3, 2.4, 0.6, st, size=18, bold=True, color=EMERALD if idx == 2 else SKY)
        _add_text(s6, x + 0.2, 3.15, 2.4, 2.2, sd, size=14, color=INK_PRIMARY)

    # Slide 7: Live KPI Snapshot
    s7 = prs.slides.add_slide(blank)
    _add_header(
        s7,
        dash.factory_name,
        "06 · JORIY KO'RSATKICHLAR",
        "Bazadagi jonli raqamlar",
        7,
        "Jonli ko'rsatkichlar.",
    )
    t_cards = [
        (f"{dash.kpi.total_orders} ta", "Faol buyurtmalar", SKY),
        (f"${dash.kpi.total_money_at_risk_usd:,.0f}", "Jarima va brak xavfi", CRIMSON if dash.kpi.total_money_at_risk_usd > 0 else EMERALD),
        (f"{dash.kpi.total_pripiska_units} dona", "Hisobdagi farq", AMBER),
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
        f"Topilgan ogohlantirishlar: {len(dash.balance_alerts)} ta  |  "
        f"Ishga chiqish: {dash.kpi.overall_efficiency_pct}%  |  "
        f"Hamkor sehlar: {len(dash.subcontractors)} ta  |  "
        f"Oxirgi seh xabarlari: {len(dash.recent_reports)} ta",
        size=16,
        bold=True,
        color=INK_PRIMARY,
    )

    # Slide 8: Cashflow
    s8 = prs.slides.add_slide(blank)
    _add_header(
        s8,
        dash.factory_name,
        "07 · KASSA OQIMI (4 HAFTA)",
        "Kelayotgan 30 kunlik tushum va xarajatlar",
        8,
        "4 haftalik kassa oqimi.",
    )
    for idx, wk in enumerate(dash.cashflow_30d[:4]):
        y = 1.6 + idx * 1.28
        clr = CRIMSON if wk.is_cash_gap else EMERALD
        gap_txt = f"Yetishmovchilik: -{wk.cash_gap_uzs_mln:.1f} mln so'm" if wk.is_cash_gap else "Yetarli"
        _add_card(s8, 0.65, y, 12.0, 1.1)
        _add_text(s8, 0.9, y + 0.2, 4.2, 0.4, wk.week_label, size=15, bold=True, color=INK_PRIMARY)
        _add_text(
            s8,
            5.2,
            y + 0.2,
            3.5,
            0.4,
            f"Tushum: ${wk.projected_inflow_usd:,.0f} | Xarajat: ${wk.outflow_payroll_and_ops_usd:,.0f}",
            size=13,
            color=INK_MUTED,
        )
        _add_text(s8, 8.8, y + 0.2, 3.6, 0.4, gap_txt, size=14, bold=True, color=clr, align=PP_ALIGN.RIGHT)

    # Slide 9: Skills & Partners
    s9 = prs.slides.add_slide(blank)
    _add_header(
        s9,
        dash.factory_name,
        "08 · XODIMLAR VA HAMKORLAR",
        "Kadrlar tarkibi va hamkor sehlar",
        9,
        "Real xodimlar va hamkor sehlar.",
    )
    _add_card(s9, 0.65, 1.75, 5.8, 4.6)
    _add_text(s9, 0.95, 2.05, 5.2, 0.45, "Xodimlar holati", size=20, bold=True, color=SKY)
    skill_lines = (
        [f"• {s.skill_label_uz}: {s.present_count}/{s.required_count}" for s in dash.skills[:6]]
        if dash.skills
        else ["Hozircha xodimlar tarkibi kiritilmagan."]
    )
    _add_text(s9, 0.95, 2.7, 5.2, 3.3, "\n".join(skill_lines), size=14, color=INK_PRIMARY)

    _add_card(s9, 6.85, 1.75, 5.8, 4.6)
    _add_text(s9, 7.15, 2.05, 5.2, 0.45, "Hamkor sehlar", size=20, bold=True, color=AMBER)
    partner_lines = (
        [f"• {p.name} ({p.district or 'Hudud belgilanmagan'}): +{p.free_daily_capacity_qty}/kun" for p in dash.subcontractors[:6]]
        if dash.subcontractors
        else ["Hozircha hamkor sehlar kiritilmagan."]
    )
    _add_text(s9, 7.15, 2.7, 5.2, 3.3, "\n".join(partner_lines), size=14, color=INK_PRIMARY)

    # Slide 10: Alerts Summary
    s10 = prs.slides.add_slide(blank)
    _add_header(
        s10,
        dash.factory_name,
        "09 · OGOHLANTIRISHLAR",
        "Diqqat talab qiladigan nuqtalar",
        10,
        "Topilgan muammolar ro'yxati.",
    )
    alert_lines = (
        [f"• {a.message_uz}" for a in dash.balance_alerts[:5]]
        if dash.balance_alerts
        else ["Hozircha jiddiy muammo yoki hisob farqi aniqlanmadi."]
    )
    _add_card(s10, 0.65, 1.8, 12.0, 4.6)
    _add_text(s10, 0.95, 2.15, 11.4, 3.9, "\n\n".join(alert_lines), size=15, color=INK_PRIMARY)

    out_path: Path = settings.artifacts_dir / "tekstil_ai_pitch_deck.pptx"
    prs.save(str(out_path))
    return TextileArtifactResponse(
        file_path=str(out_path),
        download_url="/api/textile/artifacts/pitch-deck",
        item_count=len(prs.slides),
        orders_covered=len(dash.orders),
    )


def generate_textile_pdf_report(dash: DashboardResponse) -> TextileArtifactResponse:
    """Generate a clean Uzbek director PDF report from live SQLite factory data."""
    settings = get_settings()
    out_path: Path = settings.artifacts_dir / "tekstil_ai_report.pdf"
    font_reg, font_bold = _resolve_pdf_fonts()

    c = canvas.Canvas(str(out_path), pagesize=A4)
    w, h = A4
    margin_x = 16 * mm

    c.setFillColor(PDF_TERRACOTTA)
    c.setFont(font_bold, 8.5)
    c.drawString(margin_x, h - 16 * mm, "TEKSTIL YORDAMCHI · RAHBAR HISOBOTI")

    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 16)
    c.drawString(margin_x, h - 23 * mm, _norm_uz(f"{dash.factory_name} — Joriy holat"))

    c.setStrokeColor(PDF_NAVY)
    c.setLineWidth(1.4)
    c.line(margin_x, h - 26 * mm, w - margin_x, h - 26 * mm)

    y = h - 42 * mm
    c.setFillColor(PDF_BG)
    c.roundRect(margin_x, y, w - 2 * margin_x, 13 * mm, 3, fill=1, stroke=0)
    c.setFillColor(PDF_INK)
    c.setFont(font_bold, 9)
    c.drawString(
        margin_x + 4 * mm,
        y + 7.8 * mm,
        _norm_uz(
            f"Jami buyurtma: {dash.kpi.total_orders} ta  |  "
            f"Xavfli: {dash.kpi.red_count} ta  |  "
            f"Jarima va zarar xavfi: ${dash.kpi.total_money_at_risk_usd:,.0f}"
        ),
    )
    c.setFont(font_reg, 8.5)
    c.setFillColor(PDF_MUTED)
    c.drawString(
        margin_x + 4 * mm,
        y + 2.8 * mm,
        _norm_uz(
            f"Hisobdagi farq: {dash.kpi.total_pripiska_units} dona  |  "
            f"Kassa yetishmovchiligi: {dash.kpi.peak_cash_gap_uzs_mln:.1f} mln so'm ({dash.kpi.peak_cash_gap_week})"
        ),
    )

    y -= 9 * mm
    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, "1. Buyurtmalar holati")
    y -= 6 * mm

    if not dash.orders:
        c.setFont(font_reg, 9)
        c.setFillColor(PDF_MUTED)
        c.drawString(margin_x + 2 * mm, y, "Hozircha faol buyurtma kiritilmagan.")
        y -= 8 * mm
    else:
        for order in dash.orders:
            if y < 30 * mm:
                c.showPage()
                y = h - 20 * mm
            st_color = PDF_RED if order.status == "RED" else (PDF_AMBER if order.status == "YELLOW" else PDF_GREEN)
            st_uz = "XAVFLI" if order.status == "RED" else ("DIQQAT" if order.status == "YELLOW" else "JOYIDA")
            c.setFillColor(st_color)
            c.setFont(font_bold, 9)
            c.drawString(margin_x, y, f"[{st_uz}]")
            c.setFillColor(PDF_INK)
            c.drawString(
                margin_x + 18 * mm,
                y,
                _norm_uz(f"{order.order_id} · {order.product_name[:44]} ({order.line_id})"),
            )
            y -= 4.5 * mm
            c.setFont(font_reg, 8.2)
            c.setFillColor(PDF_MUTED)
            delay_str = f"{order.projected_delay_days} kun kechikish" if order.projected_delay_days > 0 else "vaqtida ketadi"
            c.drawString(
                margin_x + 4 * mm,
                y,
                _norm_uz(
                    f"Bichildi: {order.cut_qty} | Tikildi: {order.sewn_qty} | OTK: {order.qc_passed_qty} | "
                    f"Brak: {order.defect_qty} | Qadoq: {order.packed_qty}  ·  {delay_str}  ·  Xavf: ${order.money_at_risk_usd:,.0f}"
                ),
            )
            y -= 5.8 * mm

    y -= 3 * mm
    if y < 52 * mm:
        c.showPage()
        y = h - 20 * mm
    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, "2. Tekshirish kerak bo'lgan muammolar")
    y -= 6 * mm

    if not dash.balance_alerts:
        c.setFont(font_reg, 8.5)
        c.setFillColor(PDF_MUTED)
        c.drawString(margin_x + 2 * mm, y, "Hozircha ogohlantirishlar yo'q.")
        y -= 6 * mm
    else:
        for alert in dash.balance_alerts[:5]:
            c.setFillColor(PDF_INK)
            c.setFont(font_reg, 8.4)
            for wrapped in textwrap.wrap(_norm_uz(f"• {alert.message_uz}"), width=94):
                if y < 22 * mm:
                    c.showPage()
                    y = h - 20 * mm
                    c.setFont(font_reg, 8.4)
                c.drawString(margin_x + 2 * mm, y, wrapped)
                y -= 4.5 * mm
            y -= 1.5 * mm

    if dash.ai_top_scenarios and y >= 32 * mm:
        y -= 3 * mm
        c.setFillColor(PDF_NAVY)
        c.setFont(font_bold, 11)
        c.drawString(margin_x, y, "3. Eng foydali yechim tavsiyasi")
        y -= 5.5 * mm
        top = dash.ai_top_scenarios[0]
        c.setFillColor(PDF_INK)
        c.setFont(font_bold, 8.8)
        c.drawString(margin_x + 2 * mm, y, _norm_uz(f"• {top.title_uz}"))
        y -= 4.5 * mm
        c.setFont(font_reg, 8.3)
        for wrapped in textwrap.wrap(_norm_uz(top.description_uz), width=94):
            c.drawString(margin_x + 4 * mm, y, wrapped)
            y -= 4.3 * mm

    c.save()
    pages = len(PdfReader(str(out_path)).pages)
    return TextileArtifactResponse(
        file_path=str(out_path),
        download_url="/api/textile/artifacts/report-pdf",
        item_count=pages,
        orders_covered=len(dash.orders),
    )
