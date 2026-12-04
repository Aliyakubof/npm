from __future__ import annotations

from typing import Any

from app.features.textile.schemas import DemoPreset, SubcontractorPartner

FACTORY_NAME = "Namangan Trikotaj Fabrikasi"
USD_TO_UZS = 12_800

INITIAL_ORDERS: list[dict[str, Any]] = [
    {
        "order_id": "NMN-2401",
        "client_name": "Rossiyalik xaridor (Volga Retail)",
        "product_name": "Erkaklar polo futbolkasi (paxta)",
        "business_model": "FOB",
        "line_id": "3-patok",
        "total_qty": 3200,
        "cut_qty": 2100,
        "sewn_qty": 1420,
        "qc_passed_qty": 1300,
        "defect_qty": 40,
        "packed_qty": 1240,
        "smv_minutes": 9.5,
        "assigned_workers": 14,
        "present_workers": 11,
        "absent_overlock": 2,
        "absent_raspashivka": 1,
        "deadline_days": 3,
        "order_value_usd": 17_600.0,
        "daily_penalty_pct": 2.0,
        "payment_due_days": 5,
        "piece_rate_uzs": 6_800,
        "blocker_reason": "2 ta overlokchi va 1 ta raspashivkachi ishga kelmadi; 80 ta kiyim hisobda chiqmayapti",
    },
    {
        "order_id": "NMN-2402",
        "client_name": "Wildberries buyurtmachisi (Qozog'iston)",
        "product_name": "Qalin xudi (issiq futer)",
        "business_model": "FOB",
        "line_id": "2-liniya",
        "total_qty": 1800,
        "cut_qty": 1200,
        "sewn_qty": 760,
        "qc_passed_qty": 735,
        "defect_qty": 25,
        "packed_qty": 700,
        "smv_minutes": 18.0,
        "assigned_workers": 15,
        "present_workers": 13,
        "absent_overlock": 1,
        "absent_raspashivka": 1,
        "deadline_days": 4,
        "order_value_usd": 21_600.0,
        "daily_penalty_pct": 1.8,
        "payment_due_days": 7,
        "piece_rate_uzs": 13_500,
        "blocker_reason": "Zamok tugab qolgan, yangi partiya 1 kun kechikyapti",
    },
    {
        "order_id": "NMN-2403",
        "client_name": "ArtSoft Klasteri (xizmatga tikish)",
        "product_name": "Bolalar trikotaj kostyumi",
        "business_model": "CMT",
        "line_id": "4-patok",
        "total_qty": 4000,
        "cut_qty": 2950,
        "sewn_qty": 2480,
        "qc_passed_qty": 2410,
        "defect_qty": 45,
        "packed_qty": 2350,
        "smv_minutes": 10.5,
        "assigned_workers": 16,
        "present_workers": 15,
        "absent_overlock": 0,
        "absent_raspashivka": 1,
        "deadline_days": 4,
        "order_value_usd": 4_400.0,
        "daily_penalty_pct": 1.5,
        "payment_due_days": 10,
        "piece_rate_uzs": 5_400,
        "blocker_reason": "1 ta raspashivkachi yetishmayapti, tezlik sal tushgan",
    },
    {
        "order_id": "NMN-2404",
        "client_name": "Olmaota do'konlar tarmog'i",
        "product_name": "Ayollar trikotaj kardigani",
        "business_model": "FOB",
        "line_id": "5-patok",
        "total_qty": 2000,
        "cut_qty": 1750,
        "sewn_qty": 1520,
        "qc_passed_qty": 1490,
        "defect_qty": 30,
        "packed_qty": 980,
        "smv_minutes": 12.0,
        "assigned_workers": 12,
        "present_workers": 11,
        "absent_overlock": 0,
        "absent_raspashivka": 0,
        "deadline_days": 3,
        "order_value_usd": 16_000.0,
        "daily_penalty_pct": 1.5,
        "payment_due_days": 12,
        "piece_rate_uzs": 8_200,
        "blocker_reason": "Tikib bo'lingan 510 ta kiyim dazmol va qadoqlashni kutib yotibdi",
    },
    {
        "order_id": "NMN-2405",
        "client_name": "Ozon buyurtmachisi (Rossiya)",
        "product_name": "Oddiy paxta futbolka",
        "business_model": "FOB",
        "line_id": "1-liniya",
        "total_qty": 5000,
        "cut_qty": 4600,
        "sewn_qty": 4120,
        "qc_passed_qty": 4090,
        "defect_qty": 30,
        "packed_qty": 4020,
        "smv_minutes": 4.5,
        "assigned_workers": 14,
        "present_workers": 14,
        "absent_overlock": 0,
        "absent_raspashivka": 0,
        "deadline_days": 4,
        "order_value_usd": 14_500.0,
        "daily_penalty_pct": 1.0,
        "payment_due_days": 14,
        "piece_rate_uzs": 3_400,
        "blocker_reason": "",
    },
    {
        "order_id": "NMN-2406",
        "client_name": "Toshkent sport bozori (xizmatga tikish)",
        "product_name": "Erkaklar sport shimi",
        "business_model": "CMT",
        "line_id": "6-liniya",
        "total_qty": 2600,
        "cut_qty": 2300,
        "sewn_qty": 2050,
        "qc_passed_qty": 2030,
        "defect_qty": 20,
        "packed_qty": 1990,
        "smv_minutes": 8.0,
        "assigned_workers": 12,
        "present_workers": 12,
        "absent_overlock": 0,
        "absent_raspashivka": 0,
        "deadline_days": 5,
        "order_value_usd": 2_860.0,
        "daily_penalty_pct": 1.0,
        "payment_due_days": 18,
        "piece_rate_uzs": 4_600,
        "blocker_reason": "",
    },
    {
        "order_id": "NMN-2407",
        "client_name": "Yevropa buyurtmachisi (Polsha)",
        "product_name": "Ayollar uy kiyimi (pijama)",
        "business_model": "FOB",
        "line_id": "7-patok",
        "total_qty": 2400,
        "cut_qty": 2100,
        "sewn_qty": 1860,
        "qc_passed_qty": 1845,
        "defect_qty": 15,
        "packed_qty": 1810,
        "smv_minutes": 9.0,
        "assigned_workers": 12,
        "present_workers": 12,
        "absent_overlock": 0,
        "absent_raspashivka": 0,
        "deadline_days": 6,
        "order_value_usd": 19_200.0,
        "daily_penalty_pct": 1.5,
        "payment_due_days": 21,
        "piece_rate_uzs": 7_100,
        "blocker_reason": "",
    },
    {
        "order_id": "NMN-2408",
        "client_name": "Namangan klasteri (xizmatga tikish)",
        "product_name": "Maktab polo ko'ylagi",
        "business_model": "CMT",
        "line_id": "8-patok",
        "total_qty": 3500,
        "cut_qty": 3100,
        "sewn_qty": 2840,
        "qc_passed_qty": 2820,
        "defect_qty": 20,
        "packed_qty": 2760,
        "smv_minutes": 6.5,
        "assigned_workers": 12,
        "present_workers": 12,
        "absent_overlock": 0,
        "absent_raspashivka": 0,
        "deadline_days": 6,
        "order_value_usd": 3_150.0,
        "daily_penalty_pct": 1.0,
        "payment_due_days": 25,
        "piece_rate_uzs": 4_100,
        "blocker_reason": "",
    },
]

INITIAL_SKILLS: list[dict[str, Any]] = [
    {
        "skill_code": "overlock",
        "skill_label_uz": "Overlok ustasi (chet tikuvchi)",
        "required_count": 38,
        "present_count": 35,
        "daily_wage_usd": 18.0,
    },
    {
        "skill_code": "raspashivka",
        "skill_label_uz": "Raspashivka ustasi (etak-yeng)",
        "required_count": 22,
        "present_count": 19,
        "daily_wage_usd": 19.0,
    },
    {
        "skill_code": "bichuvchi",
        "skill_label_uz": "Bichuvchi (mato kesish ustasi)",
        "required_count": 12,
        "present_count": 12,
        "daily_wage_usd": 22.0,
    },
    {
        "skill_code": "dazmolchi",
        "skill_label_uz": "Dazmol va qadoqlash xodimi",
        "required_count": 18,
        "present_count": 16,
        "daily_wage_usd": 14.0,
    },
]

SUBCONTRACTOR_PARTNERS: list[SubcontractorPartner] = [
    SubcontractorPartner(
        partner_id="SUB-NAM-01",
        name="Chortoq Trikotaj Sehi (ishonchli hamkor)",
        district="Namangan, Chortoq",
        specialty="Polo va futbolka tikish",
        free_daily_capacity_qty=450,
        quality_score_aql="Sifat: 98.4% (yaxshi)",
        cost_per_unit_usd=0.65,
        verified_by_cluster=True,
    ),
    SubcontractorPartner(
        partner_id="SUB-NAM-02",
        name="Kosonsoy Tikuv Sehi (ishonchli hamkor)",
        district="Namangan, Kosonsoy",
        specialty="Qalin xudi va sport kiyimlari",
        free_daily_capacity_qty=280,
        quality_score_aql="Sifat: 97.9% (yaxshi)",
        cost_per_unit_usd=1.15,
        verified_by_cluster=True,
    ),
    SubcontractorPartner(
        partner_id="SUB-NAM-03",
        name="Davlatobod Bolalar Kiyimi Sehi",
        district="Namangan, Davlatobod",
        specialty="Bolalar kiyimi (xizmatga tikish)",
        free_daily_capacity_qty=600,
        quality_score_aql="Sifat: 99.1% (a'lo)",
        cost_per_unit_usd=0.52,
        verified_by_cluster=True,
    ),
]

DEMO_PRESETS: list[DemoPreset] = [
    DemoPreset(
        preset_id="preset-pripiska-polo",
        badge="XAVFLI · HISOB FARQI",
        title_uz="3-patok: Tikuvchilar 420 ta dedi, OTK 340 ta oldi",
        channel="telegram_voice",
        sender_name="Akmal (3-patok brigadiri)",
        message_text=(
            "3-patok NMN-2401: bugun 420 ta polo tikdik, lekin 2 ta overlokchi kelmadi. "
            "OTK faqat 340 tasini qabul qildi, 15 tasi qayta tikishga ketdi."
        ),
        expected_highlight_uz=(
            "65 ta kiyim hisobda chiqmaganini (yashirin brak yoki qo'shib yozish) darrov ko'rsatadi "
            "va jarimadan qutulish uchun 3 ta oson yo'l beradi."
        ),
    ),
    DemoPreset(
        preset_id="preset-zamok-hoodie",
        badge="XAVFLI · ZAMOK YO'Q",
        title_uz="2-liniya: Xudiga zamok tugab qoldi",
        channel="telegram_text",
        sender_name="Dilshod (2-liniya ustasi)",
        message_text=(
            "2-liniya NMN-2402 xudida zamok tugadi, 180 ta kiyim yarim tayyor turibdi. "
            "Bugun 160 ta tikildi, 155 ta OTK o'tdi, 1 ta raspashivkachi chiqmadi."
        ),
        expected_highlight_uz=(
            "Zamok kechikishi tufayli fura necha kun kechikishi va qancha jarima tushishini hisoblaydi."
        ),
    ),
    DemoPreset(
        preset_id="preset-cmt-brak",
        badge="DIQQAT · BRAK KO'P",
        title_uz="4-patok: Bolalar kostyumida 35 ta brak chiqdi",
        channel="telegram_voice",
        sender_name="Gulnora (4-patok brigadiri)",
        message_text=(
            "4-patok NMN-2403 bolalar kostyumi: 480 ta tikildi, 35 ta chok braki qayta tikishga ketdi, "
            "430 ta OTK qabul qildi, 320 ta qadoqlandi."
        ),
        expected_highlight_uz=(
            "Xizmatga tikish buyurtmasida brak va qadoqlash kechikishini oddiy raqamlarda ko'rsatadi."
        ),
    ),
    DemoPreset(
        preset_id="preset-daftar-ok",
        badge="YAXSHI · DAFTAR RASMI",
        title_uz="1-liniya: Kunlik daftar (ish joyida, bo'sh kuch bor)",
        channel="ledger_photo",
        sender_name="Sardor (1-liniya brigadiri)",
        message_text=(
            "Kunlik daftar (4-dekabr): 1-liniya NMN-2405 640 ta futbolka bichildi, "
            "620 ta tikildi, 615 ta OTK o'tdi, 5 ta brak, 600 ta qadoqlandi."
        ),
        expected_highlight_uz=(
            "1-liniyada hamma hisob toza va bo'sh tikuvchilarni qiynalayotgan 3-patokka yordamga berish mumkin."
        ),
    ),
]

INITIAL_PULSE_LINES: list[dict[str, Any]] = [
    {
        "line_id": "3-patok",
        "overtime_hours_week": 9.0,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "2-liniya",
        "overtime_hours_week": 9.5,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "4-patok",
        "overtime_hours_week": 5.0,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "5-patok",
        "overtime_hours_week": 4.5,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "1-liniya",
        "overtime_hours_week": 1.5,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "6-liniya",
        "overtime_hours_week": 2.0,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "7-patok",
        "overtime_hours_week": 1.0,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
    {
        "line_id": "8-patok",
        "overtime_hours_week": 1.5,
        "relief_score": 0,
        "last_action_type": "",
        "last_action_note_uz": "",
    },
]

INITIAL_PULSE_MOODS: list[dict[str, str]] = [
    {
        "line_id": "1-liniya",
        "mood": "good",
        "comment_uz": "Ish rejimi barqaror, smena vaqtida yopilyapti",
    },
    {
        "line_id": "1-liniya",
        "mood": "good",
        "comment_uz": "Mato va furnitura uzluksiz kelyapti",
    },
    {
        "line_id": "6-liniya",
        "mood": "good",
        "comment_uz": "Tushlik va tanaffus vaqti joyida",
    },
    {
        "line_id": "7-patok",
        "mood": "good",
        "comment_uz": "Buyurtma rejasi bo'yicha tinch ishlayapmiz",
    },
    {
        "line_id": "8-patok",
        "mood": "good",
        "comment_uz": "Yangi shogirdlar ham me'yorga tushdi",
    },
    {
        "line_id": "4-patok",
        "mood": "hard",
        "comment_uz": "Raspashivka tezligi biroz og'irlik qilyapti",
    },
    {
        "line_id": "5-patok",
        "mood": "hard",
        "comment_uz": "Dazmol stoli oldida tayyor kiyim yig'ilib qoldi",
    },
    {
        "line_id": "2-liniya",
        "mood": "hard",
        "comment_uz": "Zamok kutishda bo'sh turib qolgan vaqtlar bo'ldi",
    },
    {
        "line_id": "2-liniya",
        "mood": "tired",
        "comment_uz": "2 kundan beri qo'shimcha smenada qolib ishlayapmiz",
    },
    {
        "line_id": "3-patok",
        "mood": "tired",
        "comment_uz": "Overlok mashinasi qizib ketyapti",
    },
    {
        "line_id": "3-patok",
        "mood": "tired",
        "comment_uz": "3 kundan beri kechqurun qolyapmiz",
    },
    {
        "line_id": "3-patok",
        "mood": "hard",
        "comment_uz": "3 kishi chiqmagani uchun yuklama ikki hissa oshdi",
    },
]

SIMULATED_MOOD_COMMENTS: dict[str, list[str]] = {
    "good": [
        "Bugungi smena yengil o'tdi, kayfiyat yaxshi",
        "Uskuna va mato joyida, ishbay daromad yaxshi chiqdi",
    ],
    "hard": [
        "Bugun sur'at ancha baland, biroz qiyinroq bo'ldi",
        "Bitta mashinani sozlab berishsa tezlik qaytadi",
    ],
    "tired": [
        "Smena cho'zilib ketdi, qo'shimcha dam kerak",
        "Overlok mashinasi qizib ketyapti, charchoq sezilyapti",
    ],
}
