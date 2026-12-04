from __future__ import annotations

from app.features.opportunities.schemas import GrantItem, LangCode, LocalizedText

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


DEMO_GRANTS: list[GrantItem] = [
    GrantItem(
        grant_id="grant-demo-equip",
        title=LocalizedText(
            uz="Tikuv uskunalarini yangilash bo'yicha imtiyozli ko'mak (Namuna)",
            ru="Льготная поддержка на обновление швейного оборудования (Пример)",
            en="Sewing Equipment Modernization Support (Sample)",
        ),
        benefit=LocalizedText(
            uz="Yangi overlok va avtomat dazmol liniyalari xarajatining bir qismini qoplash",
            ru="Частичная компенсация закупки оверлоков и автоматических линий утюжки",
            en="Partial co-funding for new overlock machines and automated ironing units",
        ),
        deadline=LocalizedText(
            uz="Namunaviy muddat — haqiqiy sanani tekshiring",
            ru="Примерный срок — уточните актуальную дату",
            en="Sample deadline — verify official closing date",
        ),
        requirements=LocalizedText(
            uz="Faol eksport buyurtmalari va rasmiy bandlik (kamida 50 nafar xodim)",
            ru="Действующие экспортные заказы и официальная занятость (от 50 сотрудников)",
            en="Active export orders and registered workforce (50+ operators)",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: overlok quvvatini oshirish va kechikishni kamaytirishga qaratilgan",
            ru="Подходит вам: снижает дефицит оверлочниц и ускоряет выпуск",
            en="Good fit: addresses overlock bottlenecks and daily capacity needs",
        ),
        fit_badge=True,
        source_url="https://example.org/textile-equipment-grant-sample",
        last_verified="2026-12-05 (demo)",
        is_demo=True,
    ),
    GrantItem(
        grant_id="grant-demo-export",
        title=LocalizedText(
            uz="Eksport sertifikatsiyasi va logistika kompensatsiyasi (Namuna)",
            ru="Компенсация экспортной сертификации и логистики (Пример)",
            en="Export Certification & Freight Rebate Program (Sample)",
        ),
        benefit=LocalizedText(
            uz="Xalqaro sifat sertifikatlari (BSCI/OEKO-TEX) va yuk tashish xarajatlarini qoplaydi",
            ru="Покрытие расходов на международную сертификацию и экспортную доставку",
            en="Co-finances international compliance audits and outbound export freight",
        ),
        deadline=LocalizedText(
            uz="Namunaviy muddat — har chorak qabul",
            ru="Примерный срок — ежеквартальный приём",
            en="Sample schedule — quarterly intake",
        ),
        requirements=LocalizedText(
            uz="Trikotaj mahsulotlarini MDH yoki Yevropaga FOB shartida yetkazib berish",
            ru="Экспорт трикотажа в СНГ или ЕС на условиях FOB",
            en="FOB knitwear export shipments to CIS or European buyers",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: faol FOB eksport buyurtmalari mavjud",
            ru="Подходит вам: фабрика уже работает по экспортным FOB-контрактам",
            en="Good fit: active FOB export order book in place",
        ),
        fit_badge=True,
        source_url="https://example.org/export-logistics-grant-sample",
        last_verified="2026-12-05 (demo)",
        is_demo=True,
    ),
    GrantItem(
        grant_id="grant-demo-training",
        title=LocalizedText(
            uz="Yosh tikuvchilarni kasbga o'qitish subsidiyasi (Namuna)",
            ru="Субсидия на обучение и стажировку новых швей (Пример)",
            en="Operator Upskilling & Apprenticeship Subsidy (Sample)",
        ),
        benefit=LocalizedText(
            uz="Yetishmayotgan overlok va raspashivka ustalarini 1 oyda tayyorlash xarajati",
            ru="Финансирование 1-месячной подготовки мастеров оверлока и распошивалки",
            en="Covers 1-month vocational training stipends for shortage sewing roles",
        ),
        deadline=LocalizedText(
            uz="Namunaviy muddat — doimiy ariza asosida",
            ru="Примерный срок — открытый приём заявок",
            en="Sample schedule — rolling applications",
        ),
        requirements=LocalizedText(
            uz="Ish o'rni kafolati va ustoz-shogird biriktirish",
            ru="Гарантия трудоустройства и закрепление наставников",
            en="Guaranteed post-training placement and shop-floor mentorship",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: hozir aynan tikuv mutaxassislari yetishmovchiligi bor",
            ru="Подходит вам: прямо сейчас есть подтверждённый дефицит кадров",
            en="Good fit: closes active shortage of overlock & coverstitch staff",
        ),
        fit_badge=True,
        source_url="https://example.org/workforce-subsidy-sample",
        last_verified="2026-12-05 (demo)",
        is_demo=True,
    ),
    GrantItem(
        grant_id="grant-demo-energy",
        title=LocalizedText(
            uz="Energiya tejamkor sex va bug'-dazmol tizimi granti (Namuna)",
            ru="Грант на энергоэффективное освещение и паровые котлы (Пример)",
            en="Green Factory Energy & Steam Efficiency Grant (Sample)",
        ),
        benefit=LocalizedText(
            uz="Elektr va bug' sarfini kamaytirish uchun imtiyozli moliyalashtirish",
            ru="Льготное финансирование снижения затрат на электроэнергию и пар",
            en="Concessional co-financing to cut factory power and steam costs",
        ),
        deadline=LocalizedText(
            uz="Namunaviy muddat — yillik dastur",
            ru="Примерный срок — годовая программа",
            en="Sample schedule — annual cycle",
        ),
        requirements=LocalizedText(
            uz="Ishlab chiqarish binosi va oxirgi 6 oylik energiya sarfi hisobi",
            ru="Наличие цеха и учёт энергопотребления за последние 6 месяцев",
            en="Active production facility with 6-month utility records",
        ),
        fit_reason=LocalizedText(
            uz="Sizga mos: ko'p smenali tikuv fabrikasi xarajatlarini tushiradi",
            ru="Подходит вам: снижает себестоимость при высокой загрузке линий",
            en="Good fit: lowers unit operating cost across active sewing lines",
        ),
        fit_badge=True,
        source_url="https://example.org/green-energy-grant-sample",
        last_verified="2026-12-05 (demo)",
        is_demo=True,
    ),
]


def build_fallback_job_post(
    *,
    skill_label: str,
    missing_count: int,
    factory_name: str,
    lang: LangCode,
) -> str:
    if lang == "ru":
        return (
            f"Требуется {skill_label} ({missing_count} чел.) — {factory_name}, г. Наманган.\n"
            "• Стабильные экспортные и внутренние заказы круглый год.\n"
            "• Своевременная сдельная оплата, удобная смена и горячее питание.\n"
            "Обращаться в отдел кадров фабрики."
        )
    if lang == "en":
        return (
            f"Hiring: {skill_label} ({missing_count} open position(s)) — {factory_name}, Namangan.\n"
            "• Steady year-round knitwear orders across active sewing lines.\n"
            "• Competitive piece-rate pay, organized shift schedule, and hot meals.\n"
            "Contact the factory HR office to apply."
        )
    return (
        f"Ishga taklif qilamiz: {skill_label} ({missing_count} nafar) — {factory_name}, Namangan.\n"
        "• Yil davomida uzluksiz trikotaj buyurtmalari va qulay sharoit.\n"
        "• O'z vaqtida ishbay maosh, tartibli smena va issiq ovqat.\n"
        "Murojaat uchun fabrika bo'limiga bog'laning."
    )


def build_fallback_grant_draft(
    *,
    grant_title: str,
    factory_name: str,
    daily_capacity_units: int,
    active_orders_count: int,
    present_workers: int,
    required_workers: int,
    missing_workers: int,
    lang: LangCode,
) -> str:
    if lang == "ru":
        return (
            f"Заявка на программу: {grant_title}\n\n"
            f"Предприятие: {factory_name} (г. Наманган).\n"
            f"Текущая мощность: {daily_capacity_units} изд./день, активных заказов в работе: {active_orders_count}.\n"
            f"Штат производства: занято {present_workers} из {required_workers} необходимых специалистов "
            f"(дефицит {missing_workers} чел.).\n\n"
            "Цель поддержки: устранить узкие места на швейных потоках, закрыть нехватку профильных мастеров "
            "и обеспечить выполнение экспортных контрактов строго в срок."
        )
    if lang == "en":
        return (
            f"Grant Rationale Draft: {grant_title}\n\n"
            f"Applicant: {factory_name} (Namangan, Uzbekistan).\n"
            f"Verified Capacity: {daily_capacity_units} pcs/day across {active_orders_count} active order lines.\n"
            f"Workforce: {present_workers} of {required_workers} core specialists active "
            f"({missing_workers} shortage roles identified).\n\n"
            "Objective: Eliminate line bottlenecks, close critical operator deficits, "
            "and guarantee on-time delivery for export knitwear buyers."
        )
    return (
        f"Ariza asosi: {grant_title}\n\n"
        f"Korxona: {factory_name} (Namangan).\n"
        f"Hozirgi ishlab chiqarish quvvati: kuniga {daily_capacity_units} dona kiyim, "
        f"faol buyurtmalar soni: {active_orders_count} ta.\n"
        f"Xodimlar holati: {required_workers} nafar shtatdan {present_workers} nafari faol "
        f"({missing_workers} nafar mutaxassisga qo'shimcha ehtiyoj mavjud).\n\n"
        "Maqsad: tikuv patoklaridagi to'xtalishlarni bartaraf etish, eksport buyurtmalarini "
        "o'z vaqtida yetkazib berish va barqaror ish o'rinlarini ko'paytirish."
    )
