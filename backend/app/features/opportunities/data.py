from __future__ import annotations

from app.features.opportunities.schemas import GrantItem, LangCode, LocalizedText

TELEGRAM_CHANNEL_HANDLE = "@orifjanovv700"
TELEGRAM_CHANNEL_URL = "https://t.me/orifjanovv700"
PQ407_GRANT_ID = "pq-407-ecommerce"

DEFAULT_FACTORY_REGION = "Namangan"
DEFAULT_FACTORY_SPECIALIZATION = "Trikotaj kiyimlar"
DEFAULT_FACTORY_PHONE = "+998 90 123 45 67"

SKILL_LABELS: dict[str, LocalizedText] = {
    "overlock": LocalizedText(
        uz="Overlok ustasi",
        ru="Мастер оверлока",
        en="Overlock Operator",
    ),
    "raspashivka": LocalizedText(
        uz="Raspashivka ustasi",
        ru="Мастер распошивальной машины",
        en="Coverstitch Operator",
    ),
    "tikuvchi": LocalizedText(
        uz="Tikuvchi (universal)",
        ru="Швея-универсал",
        en="Sewing Operator",
    ),
    "bichuvchi": LocalizedText(
        uz="Bichuvchi (mato kesish)",
        ru="Закройщик",
        en="Fabric Cutter",
    ),
    "dazmolchi": LocalizedText(
        uz="Dazmol va qadoqlash xodimi",
        ru="Утюжильщик и упаковщик",
        en="Ironing & Packing Specialist",
    ),
}

# Engine-aligned penalty percentages per absent specialist (from textile/engine.py)
SKILL_PENALTY_PCT: dict[str, float] = {
    "overlock": 8.0,
    "raspashivka": 7.0,
}
DEFAULT_SKILL_PENALTY_PCT = 5.0

PRODUCT_NAME_EN_MAP: dict[str, str] = {
    "Erkaklar polo futbolkasi (paxta)": "Men's Cotton Polo Shirt",
    "Qalin xudi (issiq futer)": "Heavyweight Fleece Hoodie",
    "Bolalar trikotaj kostyumi": "Kids Knitwear Two-Piece Set",
    "Ayollar trikotaj kardigani": "Women's Knit Cardigan",
    "Oddiy paxta futbolka": "Basic Cotton Jersey T-Shirt",
    "Erkaklar sport shimi": "Men's Fleece Jogger Pants",
    "Ayollar uy kiyimi (pijama)": "Women's Cotton Loungewear Set",
    "Maktab polo ko'ylagi": "School Uniform Polo Shirt",
}

OFFICIAL_GRANTS: list[GrantItem] = [
    GrantItem(
        grant_id=PQ407_GRANT_ID,
        title=LocalizedText(
            uz="PQ-407: Tekstil elektron savdo va transport subsidiyasi",
            ru="ПП-407: Субсидия на e-commerce экспорт и транспорт",
            en="PQ-407: Textile E-Commerce & Freight Subsidy",
        ),
        benefit=LocalizedText(
            uz="WB/Ozon eksportining 3% kompensatsiyasi, reklama va xodimlar transport xarajatining 50% gacha qismini qoplash",
            ru="Компенсация 3% экспорта через WB/Ozon, покрытие до 50% расходов на рекламу и транспорт персонала",
            en="3% rebate on WB/Ozon exports plus up to 50% reimbursement of marketing and staff transport costs",
        ),
        deadline=LocalizedText(
            uz="2028-yil 1-yanvargacha",
            ru="До 1 января 2028 года",
            en="Until January 1, 2028",
        ),
        requirements=LocalizedText(
            uz="WB yoki Ozon orqali rasmiy eksport jo'natmalari va mahalliy tikuv-trikotaj ishlab chiqarish hisobi",
            ru="Официальный экспорт на WB/Ozon и подтверждённое местное текстильное производство",
            en="Registered WB/Ozon export shipments and verified domestic garment production",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: elektron savdo va eksport bilan ishlaydigan barcha O'zbekiston tekstil fabrikalari uchun",
            ru="Подходит вам: для текстильных фабрик Узбекистана, развивающих маркетплейсы и экспорт",
            en="Universal fit: tailored for garment factories in Uzbekistan scaling e-commerce and exports",
        ),
        fit_badge=True,
        source_url="https://uzts.uz",
        last_verified="2026-12-05",
        is_demo=False,
    ),
    GrantItem(
        grant_id="epauzb-export-certs",
        title=LocalizedText(
            uz="Eksport subsidiyalari va xalqaro sertifikatlar kompensatsiyasi",
            ru="Экспортные субсидии и компенсация международных сертификатов",
            en="Export Promotion & International Certification Rebate",
        ),
        benefit=LocalizedText(
            uz="OEKO-TEX, ISO, BSCI sertifikatlari va xalqaro ko'rgazma xarajatlarini qoplash",
            ru="Покрытие затрат на сертификацию OEKO-TEX, ISO, BSCI и участие в международных выставках",
            en="Reimburses OEKO-TEX, ISO, BSCI compliance audits and trade fair participation",
        ),
        deadline=LocalizedText(
            uz="Doimiy",
            ru="Постоянно",
            en="Ongoing",
        ),
        requirements=LocalizedText(
            uz="Faol eksport shartnomalari, sifat auditi rejalari va tashqi bozorlarga chiqish hujjatlari",
            ru="Действующие экспортные контракты, план прохождения аудита качества и выход на внешние рынки",
            en="Active export contracts and compliance audit readiness for foreign buyers",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: tashqi bozorlarga chiqayotgan va xalqaro sifat sertifikatini rejalashtirgan korxonalar uchun",
            ru="Подходит вам: для швейных предприятий, выходящих на экспорт и международный аудит качества",
            en="Universal fit: supports apparel manufacturers pursuing export compliance and trade shows",
        ),
        fit_badge=True,
        source_url="https://subsidiya.epauzb.uz",
        last_verified="2026-12-05",
        is_demo=False,
    ),
    GrantItem(
        grant_id="ebrd-esg-modernization",
        title=LocalizedText(
            uz="EBRD: Ishlab chiqarishni modernizatsiya va ESG/EDGE granti",
            ru="ЕБРР: Грант на модернизацию производства и ESG/EDGE",
            en="EBRD: Manufacturing Modernization & ESG/EDGE Grant",
        ),
        benefit=LocalizedText(
            uz="$30 000 – $70 000 gacha (xarajatning 75% gacha) texnik va modernizatsiya granti",
            ru="Грант до $30 000 – $70 000 (покрытие до 75% стоимости модернизации и ESG-консалтинга)",
            en="Up to $30,000 – $70,000 (up to 75% co-funding) for production upgrades & ESG/EDGE",
        ),
        deadline=LocalizedText(
            uz="Doimiy qabul",
            ru="Открытый приём заявок",
            en="Rolling Intake",
        ),
        requirements=LocalizedText(
            uz="250–500 xodim (yoki o'suvchi eksportchi), kamida 2+ yil faoliyat va moliyaviy shaffoflik",
            ru="250–500 сотрудников (или растущий экспортёр), опыт работы от 2+ лет, прозрачный учёт",
            en="250–500 employees (or growth-stage exporter), 2+ years operating history",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: ishlab chiqarish liniyalarini modernizatsiya qiluvchi va ESG standarti joriy etuvchi fabrikalar uchun",
            ru="Подходит вам: для текстильных производств на этапе модернизации линий и стандартов ESG",
            en="Universal fit: suited for expanding garment factories upgrading equipment and ESG practices",
        ),
        fit_badge=True,
        source_url="https://www.ebrd.com",
        last_verified="2026-12-05",
        is_demo=False,
    ),
    GrantItem(
        grant_id="mygov-business-subsidies",
        title=LocalizedText(
            uz="My.gov.uz: Tadbirkorlar uchun davlat subsidiyalari portali",
            ru="My.gov.uz: Единый портал государственных субсидий для бизнеса",
            en="My.gov.uz: State Business Subsidies Portal",
        ),
        benefit=LocalizedText(
            uz="Yagona oynadan barcha davlat subsidiyalari va bandlik rag'batlariga onlayn ariza topshirish",
            ru="Подача онлайн-заявок на государственные субсидии и поддержку занятости в одном окне",
            en="Single-window online submission for national subsidies and workforce incentives",
        ),
        deadline=LocalizedText(
            uz="Doimiy onlayn",
            ru="Онлайн круглогодично",
            en="Ongoing Online",
        ),
        requirements=LocalizedText(
            uz="Faol yuridik shaxs (MChJ/XK), ERI (elektron raqamli imzo) va rasmiy shtat ma'lumotlari",
            ru="Действующее юрлицо, ЭЦП (электронная цифровая подпись) и официальные данные по штату",
            en="Registered legal entity in Uzbekistan with valid e-signature and payroll records",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: O'zbekistonning barcha viloyatlaridagi tekstil korxonalari uchun bandlik va subsidiya oynasi",
            ru="Подходит вам: единое окно господдержки занятости для швейных предприятий всех регионов Узбекистана",
            en="Universal fit: nationwide single-window portal for hiring and enterprise subsidies across Uzbekistan",
        ),
        fit_badge=True,
        source_url="https://my.gov.uz",
        last_verified="2026-12-05",
        is_demo=False,
    ),
]


def build_fallback_job_post(
    *,
    skill_label: str,
    missing_count: int,
    factory_name: str,
    region: str,
    contact_phone: str,
    telegram_channel: str,
    lang: LangCode,
) -> str:
    if lang == "ru":
        return (
            f"Требуется {skill_label} ({missing_count} чел.) — {factory_name}, {region}.\n"
            "• Стабильные экспортные и внутренние заказы круглый год.\n"
            "• Своевременная сдельная оплата, удобная смена и горячее питание.\n"
            f"Тел.: {contact_phone} · Канал: {telegram_channel}"
        )
    if lang == "en":
        return (
            f"Hiring: {skill_label} ({missing_count} open position(s)) — {factory_name}, {region}.\n"
            "• Steady year-round garment orders across active sewing lines.\n"
            "• Competitive piece-rate pay, organized shift schedule, and meals.\n"
            f"Phone: {contact_phone} · Channel: {telegram_channel}"
        )
    return (
        f"Ishga taklif qilamiz: {skill_label} ({missing_count} nafar) — {factory_name}, {region}.\n"
        "• Yil davomida uzluksiz buyurtmalar va qulay ish sharoiti.\n"
        "• O'z vaqtida ishbay maosh, tartibli smena va issiq ovqat.\n"
        f"Aloqa: {contact_phone} · Kanal: {telegram_channel}"
    )


def build_fallback_grant_draft(
    *,
    grant_title: str,
    grant_id: str,
    factory_name: str,
    region: str,
    specialization: str,
    daily_capacity_units: int,
    active_orders_count: int,
    present_workers: int,
    required_workers: int,
    missing_workers: int,
    on_time_pct: float,
    fob_count: int,
    lang: LangCode,
) -> str:
    if grant_id == PQ407_GRANT_ID:
        if lang == "ru":
            return (
                f"Заявка по программе: {grant_title}\n\n"
                f"Предприятие: {factory_name} ({region}, Узбекистан).\n"
                f"Специализация: {specialization}.\n"
                f"Производственная база: {daily_capacity_units} изд./день, активных заказов: {active_orders_count} "
                f"(из них {fob_count} экспортных FOB-контрактов).\n"
                f"Кадровый состав: {present_workers} из {required_workers} специалистов (дефицит {missing_workers} чел.), "
                f"выполнение в срок: {on_time_pct:.1f}%.\n\n"
                "Запрашиваемая мера: компенсация 3% экспортного оборота WB/Ozon и до 50% расходов на рекламу "
                "и транспорт сотрудников по ПП-407 для масштабирования отгрузок."
            )
        if lang == "en":
            return (
                f"Application Rationale: {grant_title}\n\n"
                f"Applicant: {factory_name} ({region}, Uzbekistan).\n"
                f"Specialization: {specialization}.\n"
                f"Verified Metrics: {daily_capacity_units} pcs/day across {active_orders_count} active orders "
                f"({fob_count} FOB export lines).\n"
                f"Workforce & Delivery: {present_workers}/{required_workers} active specialists "
                f"({missing_workers} open roles), {on_time_pct:.1f}% on-schedule ratio.\n\n"
                "Request under PQ-407: 3% e-commerce export rebate and up to 50% co-funding for digital promotion "
                "and workforce commuter transport to scale shipments before Jan 1, 2028."
            )
        return (
            f"Ariza asosi: {grant_title}\n\n"
            f"Korxona: {factory_name} ({region}, O'zbekiston).\n"
            f"Yo'nalish: {specialization}.\n"
            f"Bazadagi haqiqiy ko'rsatkichlar: kuniga {daily_capacity_units} dona tikuv quvvati, "
            f"{active_orders_count} ta faol buyurtma ({fob_count} tasi FOB eksport yo'nalishi).\n"
            f"Xodimlar va muddat: {required_workers} nafar shtatdan {present_workers} nafari faol "
            f"({missing_workers} nafar mutaxassisga ehtiyoj bor), o'z vaqtida bajarish: {on_time_pct:.1f}%.\n\n"
            "PQ-407 bo'yicha so'rov: WB/Ozon eksportining 3% kompensatsiyasi hamda reklama va "
            "ishchilar transport xarajatlarining 50% gacha qismini qoplash orqali eksport hajmini oshirish."
        )

    if lang == "ru":
        return (
            f"Заявка на программу: {grant_title}\n\n"
            f"Предприятие: {factory_name} ({region}, Узбекистан).\n"
            f"Специализация: {specialization}.\n"
            f"Текущая мощность: {daily_capacity_units} изд./день, активных заказов: {active_orders_count} "
            f"(выполнение в срок: {on_time_pct:.1f}%).\n"
            f"Штат: занято {present_workers} из {required_workers} специалистов (дефицит {missing_workers} чел.).\n\n"
            "Цель поддержки: укрепить экспортную готовность, закрыть дефицит узких профилей "
            "и увеличить объём своевременных зарубежных отгрузок."
        )
    if lang == "en":
        return (
            f"Grant Rationale Draft: {grant_title}\n\n"
            f"Applicant: {factory_name} ({region}, Uzbekistan).\n"
            f"Specialization: {specialization}.\n"
            f"Verified Capacity: {daily_capacity_units} pcs/day across {active_orders_count} active orders "
            f"({on_time_pct:.1f}% on-schedule).\n"
            f"Workforce: {present_workers} of {required_workers} specialists active "
            f"({missing_workers} open roles).\n\n"
            "Objective: Strengthen export readiness, eliminate sewing line bottlenecks, "
            "and guarantee on-time delivery for international buyers."
        )
    return (
        f"Ariza asosi: {grant_title}\n\n"
        f"Korxona: {factory_name} ({region}, O'zbekiston).\n"
        f"Yo'nalish: {specialization}.\n"
        f"Hozirgi quvvat: kuniga {daily_capacity_units} dona kiyim, faol buyurtmalar: {active_orders_count} ta "
        f"(o'z vaqtida bajarish: {on_time_pct:.1f}%).\n"
        f"Xodimlar holati: {required_workers} nafar shtatdan {present_workers} nafari faol "
        f"({missing_workers} nafar mutaxassisga ehtiyoj mavjud).\n\n"
        "Maqsad: tikuv patoklaridagi to'xtalishlarni bartaraf etish, eksport tayyorgarligini kuchaytirish "
        "va xorijiy buyurtmachilar oldida muddatlarni kafolatlash."
    )
