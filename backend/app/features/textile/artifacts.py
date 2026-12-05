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

# Dark-Editorial Slide Palette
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
    """Resolve bundled NotoSans TTF fonts relative to backend/assets/fonts, else Helvetica."""
    fonts_dir = Path(__file__).resolve().parents[3] / "assets" / "fonts"
    reg = fonts_dir / "NotoSans-Regular.ttf"
    bold = fonts_dir / "NotoSans-Bold.ttf"
    if reg.exists() and bold.exists():
        if "NotoSans" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("NotoSans", str(reg)))
        if "NotoSans-Bold" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("NotoSans-Bold", str(bold)))
        return "NotoSans", "NotoSans-Bold"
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


def _add_header(slide: Any, kicker: str, title: str, slide_num: int, notes: str) -> None:
    _set_bg(slide)
    _add_text(slide, 0.65, 0.32, 9.0, 0.35, kicker.upper(), size=11, bold=True, color=EMERALD)
    _add_text(slide, 0.65, 0.62, 12.0, 0.65, title, size=31, bold=True, color=INK_PRIMARY)
    _add_text(
        slide,
        0.65,
        7.0,
        8.5,
        0.3,
        "Tekstil AI Yordamchi · Namangandan Butun O'zbekistonga",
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
    """Build a 10-slide plain-Uzbek dark-editorial pitch deck populated from live SQLite data."""
    settings = get_settings()
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # Slide 1: Cover
    s1 = prs.slides.add_slide(blank)
    _set_bg(s1)
    _add_text(s1, 0.8, 1.3, 9.5, 0.4, "BIZNES TREK · TIKUV VA TEKSTIL FABRIKALARI", size=14, bold=True, color=EMERALD)
    _add_text(s1, 0.8, 1.85, 11.5, 1.4, "Tekstil AI Yordamchi", size=50, bold=True, color=INK_PRIMARY)
    _add_text(
        s1,
        0.8,
        3.2,
        10.8,
        1.1,
        "Tikuv sehidagi yo'qotish, yashirin brak va kechikishni 5 kun oldin to'xtatadigan eng sodda Telegram yordamchi.",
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
        f"Sinov fabrikasi: {dash.factory_name}  |  Jonli Bot: @Textile_1_bot  |  O'rnatish: 1 hafta",
        size=16,
        bold=True,
        color=SKY,
    )
    s1.notes_slide.notes_text_frame.text = "0:00-0:20: Salomlashish va 1 jumlali sodda maqsad."

    # Slide 2: Real Textile Problems (5 everyday Namangan pains)
    s2 = prs.slides.add_slide(blank)
    _add_header(
        s2,
        "01 · FABRIKADAGI 5 TA HAQIQIY MUAMMO",
        "Namangan tikuv sehlari har kuni qayerda pul yo'qotadi?",
        2,
        "0:20-0:55: Har bir tekstil rahbari boshidan o'tkazadigan 5 ta real og'riq.",
    )
    real_problems = [
        ("1. Hisob chiqmaydi", "Tikuvchilar 420 ta tikdik deydi, OTK 340 ta oladi — 80 ta kiyim qani?", CRIMSON),
        ("2. Zamok / mato tugaydi", "Yarim yo'lda zamok, birka tugaydi yoki mato rangi har xil (raznoton) chiqadi.", AMBER),
        ("3. Tikuvchi kelmaydi", "2 ta overlokchi kelmasa, fura kechikishini rahbar faqat oxirgi kuni biladi.", CRIMSON),
        ("4. Dazmolda qolib ketadi", "Tayyor kiyim dazmol va qadoqlash stolida tog'-tog' bo'lib yig'ilib qoladi.", SKY),
        ("5. Oylik kuni pul yo'q", "Buyurtma 3 kun kechiksa, 15 kunlik oylik berishga kassada pul yetmaydi.", AMBER),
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

    # Slide 3: Simple 1-to-1 Solutions
    s3 = prs.slides.add_slide(blank)
    _add_header(
        s3,
        "02 · HAR BIR MUAMMOGA ODDIY YECHIM",
        "Murakkab dastur emas — 5 ta muammoga 5 ta aniq javob",
        3,
        "0:55-1:25: Har bir real muammoni tizimimiz qanday sodda yo'l bilan hal qiladi.",
    )
    pairs = [
        ("Hisob chiqmaydi (qo'shib yozish / yashirin brak)", "Bichish -> Tikish -> OTK -> Qadoq sonlarini har kuni solishtirib, farqni darrov aytadi."),
        ("Zamok, birka tugashi yoki mato (raznoton)", "Usta Telegramda 1 ta ovoz yuboradi -> rahbar darrov qancha zarar bo'lishini ko'radi."),
        ("Overlokchi / raspashivkachi kelmasligi", "3-5 kun oldin kechikishni hisoblab, qaysi liniyadan odam o'tkazishni taklif qiladi."),
        ("Dazmol va qadoqlashda kiyim yig'ilib qolishi", "OTK bilan qadoq farqi oshsa, darrov 'qadoqlovchi qo'shing' degan signal beradi."),
        ("Oylik kuni kassada pul yetmay qolishi", "Kechikishni pulda ko'rsatadi: qaysi haftada necha mln so'm yetmasligini oldindan aytadi."),
    ]
    for idx, (prob, sol) in enumerate(pairs):
        y = 1.55 + idx * 1.03
        _add_card(s3, 0.65, y, 5.4, 0.88)
        _add_text(s3, 0.85, y + 0.22, 5.0, 0.5, prob, size=13, bold=True, color=AMBER)
        _add_card(s3, 6.25, y, 6.4, 0.88)
        _add_text(s3, 6.45, y + 0.18, 6.0, 0.58, sol, size=13, color=INK_PRIMARY)

    # Slide 4: How It Works (Only 3 Simple Steps!)
    s4 = prs.slides.add_slide(blank)
    _add_header(
        s4,
        "03 · ATIGI 3 TA ODDIY QADAM",
        "Sehda kompyuter kerak emas — hamma narsa Telegramda",
        4,
        "1:25-1:50: Brigadirdan rahbargacha 3 ta tushunarli qadam.",
    )
    steps_3 = [
        ("1-QADAM", "Brigadir Telegramda yuboradi", "Ovozli xabar, qisqa matn yoki daftar rasmini @Textile_1_bot ga tashlaydi.\n\nBot esa darrov brigadirga BUGUNGI ISHBAY PULINI hisoblab qaytaradi!", SKY),
        ("2-QADAM", "Tizim muammoni tutadi", "AI yozuv/rasmni o'qiydi, aniq formula esa:\n• Nechta kiyim chiqmayapti?\n• Necha kun kechikyapti?\n• Qancha jarima xavfi bor?\nshuni 2 soniyada chiqaradi.", AMBER),
        ("3-QADAM", "Rahbar 1 tugma bilan yechadi", "Rahbar ekranida 3 ta tayyor yechim chiqadi:\n• Boshqa liniyadan odam qo'yish\n• Kechki smena ochish\n• Hamkor sehga berish\nEng foydalisini 1 bosishda tanlaydi!", EMERALD),
    ]
    for idx, (tag, title_s, body_s, clr) in enumerate(steps_3):
        x = 0.65 + idx * 4.1
        _add_card(s4, x, 1.7, 3.85, 4.8)
        _add_text(s4, x + 0.25, 1.95, 3.35, 0.35, tag, size=12, bold=True, color=clr)
        _add_text(s4, x + 0.25, 2.38, 3.35, 0.65, title_s, size=20, bold=True, color=INK_PRIMARY)
        _add_text(s4, x + 0.25, 3.2, 3.35, 3.1, body_s, size=14, color=INK_MUTED)

    # Slide 5: Live Demo Proof
    s5 = prs.slides.add_slide(blank)
    _add_header(
        s5,
        "04 · JONLI FABRIKA HOLATI",
        f"{dash.factory_name}: Hozir qaysi buyurtmalar xavfda?",
        5,
        "1:45-2:45: Jonli demo — Telegram xabari -> hisob farqi -> 1 klikda yechim.",
    )
    top_orders = sorted(dash.orders, key=lambda o: -o.money_at_risk_usd)[:4]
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
            f"Kechikish: {order.projected_delay_days} kun  |  Zarar xavfi: ${order.money_at_risk_usd:,.0f}",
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
            f"{order.line_id} · 1 donaga {order.smv_minutes} daqiqa · Hisob farqi: {order.balance_discrepancy_qty} ta · {order.blocker_reason or 'Ish maromida ketmoqda'}",
            size=12,
            color=INK_MUTED,
        )

    # Slide 6: Architecture (Plain language + Tech clarity)
    s6 = prs.slides.add_slide(blank)
    _add_header(
        s6,
        "05 · NEGA XATO QILMAYDI?",
        "AI matn va rasmni o'qiydi, barcha pulni aniq formula hisoblaydi",
        6,
        "2:45-3:15: AI gallyutsinatsiya qilmasligi uchun Neuro-Symbolic ajratma.",
    )
    stages = [
        ("1. Oson yuborish", "Brigadir Telegramdan\novoz, matn yoki\ndaftar rasmi yuboradi"),
        ("2. Gemini AI o'qiydi", "Seh so'zlari va\nqo'lyozmani toza\nraqamlarga ajratadi"),
        ("3. Aniq hisob-kitob", "Python formulalari\nkechikish, farq va\npulni 100% aniq sanaydi"),
        ("4. Tayyor maslahat", "Rahbarga o'zbek tilida\n3 ta foydali yechim +\noflayn himoya"),
    ]
    for idx, (st, sd) in enumerate(stages):
        x = 0.65 + idx * 3.08
        _add_card(s6, x, 2.0, 2.8, 3.8)
        _add_text(s6, x + 0.2, 2.3, 2.4, 0.6, st, size=18, bold=True, color=EMERALD if idx == 2 else SKY)
        _add_text(s6, x + 0.2, 3.15, 2.4, 2.2, sd, size=14, color=INK_PRIMARY)

    # Slide 7: Live Reliability
    s7 = prs.slides.add_slide(blank)
    _add_header(
        s7,
        "06 · ISHONCHLI VA TEZKOR",
        "Sehda internet sekinlashsa ham tizim to'xtab qolmaydi",
        7,
        "3:15-3:35: Tezlik va oflayn ishlash kafolati.",
    )
    t_cards = [
        (f"{dash.kpi.total_orders} ta", "Kuzatilayotgan buyurtmalar", SKY),
        ("0.02 soniya", "Rahbar ekrani ochilish tezligi", EMERALD),
        ("100% Zaxira", "Internet uzilsa ham ishlaydi", AMBER),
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
        f"Topilgan muammolar: {len(dash.balance_alerts)} ta  |  "
        f"Ishga chiqish ko'rsatkichi: {dash.kpi.overall_efficiency_pct}%  |  "
        f"Ishonchli hamkor sehlar: {len(dash.subcontractors)} ta",
        size=16,
        bold=True,
        color=INK_PRIMARY,
    )

    # Slide 8: Scaling Roadmap
    s8 = prs.slides.add_slide(blank)
    _add_header(
        s8,
        "07 · KENGAYISH REJASI",
        "Namangandagi 5 ta sehdan butun O'zbekistongacha",
        8,
        "3:35-4:10: Klaster va uning ishonchli hamkor sehlari — sirlar 100% yopiq!",
    )
    phases = [
        ("1-bosqich · 1-3 oy", "Namangan Piloti", "5-10 ta o'rta tikuv sehida (50-300 xodim) ishga tushiramiz. Kechikish va yashirin brakni 20-30% kamaytiramiz."),
        ("2-bosqich · 4-8 oy", "Klaster va Hamkor Sehlar", "Yirik eksport klasteri va uning o'zi tanlagan 10-30 ta hamkor sehlari uchun yopiq nazorat (raqobatchiga ko'rinmaydi!)."),
        ("3-bosqich · 9-18 oy", "Butun O'zbekiston", "Andijon, Farg'ona, Toshkent, Buxoro va Samarqand fabrikalariga oylik obuna + 1C bilan ulanish."),
    ]
    for idx, (tm, tt, td) in enumerate(phases):
        x = 0.65 + idx * 4.1
        _add_card(s8, x, 1.75, 3.85, 4.7)
        _add_text(s8, x + 0.25, 2.05, 3.35, 0.4, tm, size=13, bold=True, color=EMERALD)
        _add_text(s8, x + 0.25, 2.55, 3.35, 0.65, tt, size=21, bold=True, color=INK_PRIMARY)
        _add_text(s8, x + 0.25, 3.35, 3.35, 2.8, td, size=14, color=INK_MUTED)

    # Slide 9: Pricing & ROI
    s9 = prs.slides.add_slide(blank)
    _add_header(
        s9,
        "08 · NARX VA FOYDA",
        "1 ta jarimadan qutulish — 1 yillik to'lovni 5 barobar oqlaydi",
        9,
        "4:10-4:35: Oddiy va tushunarli oylik narxlar.",
    )
    _add_card(s9, 0.65, 1.75, 5.8, 4.6)
    _add_text(s9, 0.95, 2.1, 5.2, 0.5, "O'rta tikuv sehi (50-300 ishchi)", size=20, bold=True, color=SKY)
    _add_text(s9, 0.95, 2.8, 5.2, 0.9, "$99 - $199 / oy", size=40, bold=True, color=EMERALD)
    _add_text(
        s9,
        0.95,
        3.9,
        5.2,
        2.0,
        "• Cheksiz Telegram ovoz, matn va daftar rasmi hisobotlari\n"
        "• Yashirin brak / qo'shib yozishni aniqlash va kechikish signali\n"
        "• Bitta eksport jarimasi ($1,400+) dan qutulishning o'zi 1 yilga yetadi.",
        size=14,
        color=INK_PRIMARY,
    )
    _add_card(s9, 6.85, 1.75, 5.8, 4.6)
    _add_text(s9, 7.15, 2.1, 5.2, 0.5, "Yirik klaster + hamkor sehlar", size=20, bold=True, color=AMBER)
    _add_text(s9, 7.15, 2.8, 5.2, 0.9, "$490 - $900 / oy", size=40, bold=True, color=AMBER)
    _add_text(
        s9,
        7.15,
        3.9,
        5.2,
        2.0,
        "• Klaster va 20 tagacha ishonchli hamkor sehni bir joydan ko'rish\n"
        "• Har bir korxona ma'lumoti alohida va maxfiy saqlanadi\n"
        "• Buxgalteriya (1C) ga tayyor hisobot chiqarish.",
        size=14,
        color=INK_PRIMARY,
    )

    # Slide 10: Team & Next Step
    s10 = prs.slides.add_slide(blank)
    _add_header(
        s10,
        "09 · JAMOA VA KEYINGI QADAM",
        "1 hafta ichida Namangan fabrikasida ishga tushirishga tayyormiz",
        10,
        "4:35-5:00: Jamoa va trek egasi bilan keyingi 7 kunlik reja.",
    )
    _add_card(s10, 0.65, 1.85, 5.8, 3.0)
    _add_text(s10, 0.95, 2.15, 5.2, 0.5, "Dasturchi 1 — Server, AI va Hisob-kitob", size=19, bold=True, color=SKY)
    _add_text(
        s10,
        0.95,
        2.8,
        5.2,
        1.7,
        "Telegram bot (@Textile_1_bot), Gemini ovoz/daftar tahlili, aniq kechikish va jarima hisobi.",
        size=15,
        color=INK_MUTED,
    )
    _add_card(s10, 6.85, 1.85, 5.8, 3.0)
    _add_text(s10, 7.15, 2.15, 5.2, 0.5, "Dasturchi 2 — Rahbar Ekrani va Dizayn", size=19, bold=True, color=EMERALD)
    _add_text(
        s10,
        7.15,
        2.8,
        5.2,
        1.7,
        "Rahbar svetofor ekrani, 30 kunlik oylik kassa grafigi va jonli 'Nima bo'lsa?' sinov paneli.",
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
        "Keyingi 7 kun: Birinchi Namangan fabrikasida brigadirlarga @Textile_1_bot ni ulash va birinchi oyda kechikishni kamaytirish.",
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
    """Generate a clean, human-readable Uzbek director PDF brief using Noto Sans typography."""
    settings = get_settings()
    out_path: Path = settings.artifacts_dir / "tekstil_ai_report.pdf"
    font_reg, font_bold = _resolve_pdf_fonts()

    c = canvas.Canvas(str(out_path), pagesize=A4)
    w, h = A4
    margin_x = 16 * mm

    # Header band
    c.setFillColor(PDF_TERRACOTTA)
    c.setFont(font_bold, 8.5)
    c.drawString(margin_x, h - 16 * mm, "TEKSTIL AI YORDAMCHI · RAHBAR UCHUN QISQA HISOBOT")

    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 16)
    c.drawString(margin_x, h - 23 * mm, _norm_uz(f"{dash.factory_name} — Bugungi holat"))

    c.setStrokeColor(PDF_NAVY)
    c.setLineWidth(1.4)
    c.line(margin_x, h - 26 * mm, w - margin_x, h - 26 * mm)

    # KPI summary box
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
            f"Xavfli (Qizil): {dash.kpi.red_count} ta  |  "
            f"Jarima va zarar xavfi: ${dash.kpi.total_money_at_risk_usd:,.0f}"
        ),
    )
    c.setFont(font_reg, 8.5)
    c.setFillColor(PDF_MUTED)
    c.drawString(
        margin_x + 4 * mm,
        y + 2.8 * mm,
        _norm_uz(
            f"Hisobda chiqmayotgan kiyim: {dash.kpi.total_pripiska_units} dona  |  "
            f"Oylik kuni kassa yetishmovchiligi: {dash.kpi.peak_cash_gap_uzs_mln:.1f} mln so'm ({dash.kpi.peak_cash_gap_week})"
        ),
    )

    y -= 9 * mm
    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, "1. Buyurtmalar holati (qaysi biri kechikyapti?)")
    y -= 6 * mm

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
                f"Brak: {order.defect_qty} | Qadoq: {order.packed_qty}  ·  {delay_str}  ·  Zarar xavfi: ${order.money_at_risk_usd:,.0f}"
            ),
        )
        y -= 5.8 * mm

    y -= 3 * mm
    if y < 52 * mm:
        c.showPage()
        y = h - 20 * mm
    c.setFillColor(PDF_NAVY)
    c.setFont(font_bold, 11)
    c.drawString(margin_x, y, "2. Darhol tekshirish kerak bo'lgan muammolar")
    y -= 6 * mm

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
