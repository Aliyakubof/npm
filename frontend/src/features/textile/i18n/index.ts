import type { LanguageCode, PageId, TrafficLight } from "../types";

export interface MinimalDictionary {
  brandName: string;
  brandSub: string;
  nav: Record<PageId, { title: string; subtitle: string }>;
  status: Record<TrafficLight, string>;
  resetDemo: string;
  resetting: string;
  liveSync: string;
  offlineSafe: string;
  exportPdf: string;
  exportPptx: string;
  openTelegram: string;
  days: string;
  pcs: string;
  uzs: string;
  mlnUzs: string;
  onTime: string;
  loading: string;
  retry: string;
  overview: {
    metricRisk: string;
    metricRiskSub: string;
    metricGap: string;
    metricGapSub: string;
    metricCash: string;
    metricCashSub: string;
    metricStaff: string;
    metricStaffSub: string;
    alertButton: string;
    sendReportCta: string;
    allClearTitle: string;
    allClearDesc: string;
    cashTitle: string;
    cashSub: string;
    inflowLabel: string;
    outflowLabel: string;
    gapTag: string;
    ordersTitle: string;
    viewAll: string;
  };
  orders: {
    all: string;
    colOrder: string;
    colStages: string;
    colDelay: string;
    colRisk: string;
    colStatus: string;
    panelTitle: string;
    panelSub: string;
    scenariosLabel: string;
    costWord: string;
    savedWord: string;
    netWord: string;
    applyBtn: string;
    applyingBtn: string;
    customToggle: string;
    sliderOverlock: string;
    sliderOvertime: string;
    sliderSubcontract: string;
    toggleBlocker: string;
    beforeAfterDelay: string;
    beforeAfterRisk: string;
    netProfitLabel: string;
    aiAdviceLabel: string;
    stageCut: string;
    stageSew: string;
    stageQc: string;
    stagePack: string;
  };
  brigadir: {
    feedTitle: string;
    feedSub: string;
    emptyTitle: string;
    emptySub: string;
    presetsTitle: string;
    presetsSub: string;
    placeholder: string;
    send: string;
    sending: string;
    addPhoto: string;
    addAudio: string;
    removeFile: string;
    latestReceipt: string;
    sewVsQc: string;
    defectLabel: string;
    pieceRateLabel: string;
    solveInOrders: string;
    botLiveHint: string;
    fileError: string;
  };
  cluster: {
    staffTitle: string;
    staffSub: string;
    presentWord: string;
    missingWord: string;
    partnersTitle: string;
    partnersSub: string;
    privacyBadge: string;
    colPartner: string;
    colSpec: string;
    colCapacity: string;
    colQuality: string;
    colPrice: string;
    perDay: string;
  };
  toasts: {
    resetDone: string;
    decisionApplied: string;
    reportAccepted: string;
    newTelegramArrived: string;
    exportedPdf: string;
    exportedPptx: string;
  };
}

const UZ: MinimalDictionary = {
  brandName: "Tekstil Yordamchi",
  brandSub: "Namangan fabrikasi",
  nav: {
    overview: {
      title: "Bugungi holat",
      subtitle: "Qayerda kechikish, yo'qotish va pul xavfi bor — bir qarashda",
    },
    orders: {
      title: "Buyurtmalar va yechimlar",
      subtitle: "Har bir buyurtma holati va 1 klikda foydali yechim sinovi",
    },
    brigadir: {
      title: "Telegram va sex hisoboti",
      subtitle: "Ovoz, matn yoki daftar rasmini yuboring — tizim o'zi sanaydi",
    },
    cluster: {
      title: "Xodimlar va hamkor sexlar",
      subtitle: "Qaysi kasb yetishmayapti va ishonchli hamkorlarda bo'sh joylar",
    },
  },
  status: {
    RED: "Xavfli",
    YELLOW: "Diqqat",
    GREEN: "Joyida",
  },
  resetDemo: "Asl holat",
  resetting: "Yangilanmoqda...",
  liveSync: "Jonli · AI faol",
  offlineSafe: "Oflayn himoya",
  exportPdf: "PDF hisobot",
  exportPptx: "10-slayd PPTX",
  openTelegram: "Telegramda ochish",
  days: "kun",
  pcs: "ta",
  uzs: "so'm",
  mlnUzs: "mln so'm",
  onTime: "Vaqtida",
  loading: "Fabrika ma'lumotlari yuklanmoqda...",
  retry: "Qayta urinish",
  overview: {
    metricRisk: "Jarima va zarar xavfi",
    metricRiskSub: "Kechikish va brak tufayli yo'qotilishi mumkin",
    metricGap: "Hisobda chiqmayotgan kiyim",
    metricGapSub: "Tikish va OTK o'rtasidagi farq",
    metricCash: "Oylik kuni yetmaydigan pul",
    metricCashSub: "Kassa uzilishi xavfi",
    metricStaff: "Ishga chiqish",
    metricStaffSub: "Sex xodimlarining bugungi qatnovi",
    alertButton: "Yechimni ko'rish",
    sendReportCta: "Sexdan hisobot yuborish",
    allClearTitle: "Hamma sexlarda hisob-kitob toza",
    allClearDesc: "Bichish, tikish, OTK va qadoqlash sonlari bir-biriga to'liq mos.",
    cashTitle: "Kelasi 4 hafta · Kirim va oylik kassasi",
    cashSub: "Har 15 kunda oylik berish kunlari alohida belgilangan",
    inflowLabel: "Kutilayotgan kirim ($)",
    outflowLabel: "Oylik va xarajat ($)",
    gapTag: "Yetishmovchilik",
    ordersTitle: "E'tibor talab buyurtmalar",
    viewAll: "Barchasini ko'rish",
  },
  orders: {
    all: "Barchasi",
    colOrder: "Buyurtma",
    colStages: "Bichish → Tikish → OTK → Qadoq",
    colDelay: "Kechikish",
    colRisk: "Zarar xavfi",
    colStatus: "Holat",
    panelTitle: "Yechim sinovi",
    panelSub: "Tayyor yo'lni tanlang — kechikish va foyda darrov hisoblanadi",
    scenariosLabel: "3 ta eng foydali yechim",
    costWord: "Xarajat",
    savedWord: "Saqlangan jarima",
    netWord: "Sof foyda",
    applyBtn: "Qarorni qo'llash",
    applyingBtn: "Saqlanmoqda...",
    customToggle: "Qo'lda sozlash (slayderlar)",
    sliderOverlock: "Qo'shimcha overlokchi",
    sliderOvertime: "Kechki smena (soat)",
    sliderSubcontract: "Hamkor sexga berish",
    toggleBlocker: "Zamok / mato muammosini tezkor hal qilish",
    beforeAfterDelay: "Kechikish",
    beforeAfterRisk: "Zarar xavfi",
    netProfitLabel: "Cho'ntakda qoladi",
    aiAdviceLabel: "Yordamchi xulosasi",
    stageCut: "Bichish",
    stageSew: "Tikish",
    stageQc: "OTK",
    stagePack: "Qadoq",
  },
  brigadir: {
    feedTitle: "Sexdan kelgan hisobotlar",
    feedSub: "Telefondan @Textile_1_bot ga yuborilgan xabarlar ham shu yerda ko'rinadi",
    emptyTitle: "Hali yangi hisobot kelmagan",
    emptySub: "O'ng tomondagi tayyor misolni bosing yoki pastga oddiy matn/rasm tashlang.",
    presetsTitle: "1 klikda sinab ko'ring",
    presetsSub: "Namangan sexlaridagi real holatlar",
    placeholder: "Masalan: 3-patok NMN-2401 420 ta polo tikdik, 2 overlokchi kelmadi, OTK 340 ta oldi...",
    send: "Yuborish",
    sending: "Tahlil...",
    addPhoto: "Daftar rasmi",
    addAudio: "Ovoz fayli",
    removeFile: "Olib tashlash",
    latestReceipt: "Oxirgi hisobot natijasi",
    sewVsQc: "Tikish / OTK",
    defectLabel: "Brak",
    pieceRateLabel: "Bugungi ishbay haqi",
    solveInOrders: "Buyurtmada yechish",
    botLiveHint: "Bot faol — telefondan yuborsangiz 4 soniyada shu yerda chiqadi",
    fileError: "Fayl 5 MB dan kichik bo'lishi kerak.",
  },
  cluster: {
    staffTitle: "Bugungi xodimlar holati",
    staffSub: "Qaysi kasb egalari yetishmayotgani aniq ko'rsatilgan",
    presentWord: "ishda",
    missingWord: "yetishmaydi",
    partnersTitle: "Ishonchli hamkor sexlar (yopiq tarmoq)",
    partnersSub: "Faqat o'zimiz tasdiqlagan sexlar — tijorat siri raqobatchiga ochilmaydi",
    privacyBadge: "Ma'lumotlar yopiq",
    colPartner: "Hamkor sex",
    colSpec: "Yo'nalishi",
    colCapacity: "Bo'sh quvvat",
    colQuality: "Sifat",
    colPrice: "1 dona tikish",
    perDay: "dona/kun",
  },
  toasts: {
    resetDone: "Barcha ma'lumotlar boshlang'ich holatga qaytarildi",
    decisionApplied: "Qaror qo'llandi — buyurtma holati yangilandi!",
    reportAccepted: "Hisobot qabul qilindi va hisob-kitob yangilandi",
    newTelegramArrived: "Telegram botdan yangi hisobot keldi!",
    exportedPdf: "Rahbar PDF hisoboti yuklab olindi",
    exportedPptx: "10 slaydli taqdimot (PPTX) yuklab olindi",
  },
};

const RU: MinimalDictionary = {
  ...UZ,
  brandName: "Текстиль Помощник",
  brandSub: "Фабрика Наманган",
  nav: {
    overview: { title: "Сегодня", subtitle: "Задержки, потери и кассовый риск на одном экране" },
    orders: { title: "Заказы и решения", subtitle: "Статус каждого заказа и проверка решений в 1 клик" },
    brigadir: { title: "Telegram и цех", subtitle: "Голос, текст или фото тетради — система посчитает сама" },
    cluster: { title: "Кадры и партнёры", subtitle: "Дефицит швей и свободные мощности проверенных цехов" },
  },
  status: { RED: "Риск", YELLOW: "Внимание", GREEN: "В норме" },
  resetDemo: "Сбросить",
  resetting: "Сброс...",
  liveSync: "Онлайн · AI активен",
  offlineSafe: "Офлайн-защита",
  exportPdf: "PDF отчёт",
  exportPptx: "Презентация PPTX",
  openTelegram: "Открыть в Telegram",
  days: "дн",
  pcs: "шт",
  uzs: "сум",
  mlnUzs: "млн сум",
  onTime: "В срок",
  loading: "Загрузка данных фабрики...",
  retry: "Повторить",
  overview: {
    ...UZ.overview,
    metricRisk: "Риск штрафа и брака",
    metricRiskSub: "Возможные потери по текущим заказам",
    metricGap: "Расхождение учёта",
    metricGapSub: "Разница между пошивом и ОТК",
    metricCash: "Нехватка к зарплате",
    metricCashSub: "Кассовый разрыв в день выплаты",
    metricStaff: "Выход на смену",
    metricStaffSub: "Занятость мастеров цеха сегодня",
    alertButton: "Подобрать решение",
    sendReportCta: "Отправить отчёт из цеха",
    cashTitle: "4 недели · Поступления и выплаты зарплаты",
    cashSub: "Дни сдельной зарплаты каждые 15 дней выделены отдельно",
    ordersTitle: "Заказы, требующие внимания",
    viewAll: "Все заказы",
  },
  orders: {
    ...UZ.orders,
    all: "Все",
    colOrder: "Заказ",
    colStages: "Крой → Пошив → ОТК → Упаковка",
    colDelay: "Задержка",
    colRisk: "Риск",
    colStatus: "Статус",
    panelTitle: "Проверка решения",
    panelSub: "Выберите готовый вариант — сразу увидите экономию",
    scenariosLabel: "3 лучших решения",
    costWord: "Затраты",
    savedWord: "Спасённый штраф",
    netWord: "Чистая выгода",
    applyBtn: "Применить решение",
    applyingBtn: "Сохранение...",
    customToggle: "Ручная настройка",
    aiAdviceLabel: "Вывод помощника",
    stageCut: "Крой",
    stageSew: "Пошив",
    stageQc: "ОТК",
    stagePack: "Упаковка",
  },
  brigadir: {
    ...UZ.brigadir,
    feedTitle: "Отчёты из цеха",
    feedSub: "Сообщения из @Textile_1_bot появляются здесь автоматически",
    presetsTitle: "Быстрая проверка (1 клик)",
    presetsSub: "Реальные сценарии цехов Намангана",
    send: "Отправить",
    sending: "Анализ...",
    addPhoto: "Фото тетради",
    addAudio: "Аудио",
    latestReceipt: "Результат последнего отчёта",
    pieceRateLabel: "Сдельный заработок за день",
    solveInOrders: "Решить в заказах",
  },
  cluster: {
    ...UZ.cluster,
    staffTitle: "Выход сотрудников сегодня",
    staffSub: "Где не хватает специалистов прямо сейчас",
    partnersTitle: "Проверенные цеха-партнёры",
    partnersSub: "Закрытая сеть кластера — данные не видны конкурентам",
    privacyBadge: "Данные закрыты",
  },
};

const EN: MinimalDictionary = {
  ...UZ,
  brandName: "Textile Copilot",
  brandSub: "Namangan Factory",
  nav: {
    overview: { title: "Today", subtitle: "Delays, missing garments, and cash risk at a glance" },
    orders: { title: "Orders & What-If", subtitle: "Live order tracker and 1-click costed rescue decisions" },
    brigadir: { title: "Telegram & Floor", subtitle: "Send voice, text, or a ledger photo — auto-parsed instantly" },
    cluster: { title: "Team & Partners", subtitle: "Operator availability and cluster-verified partner workshops" },
  },
  status: { RED: "At risk", YELLOW: "Watch", GREEN: "On track" },
  resetDemo: "Reset demo",
  resetting: "Resetting...",
  liveSync: "Live · AI ready",
  offlineSafe: "Offline safe",
  exportPdf: "PDF brief",
  exportPptx: "10-slide PPTX",
  openTelegram: "Open Telegram",
  days: "d",
  pcs: "pcs",
  uzs: "UZS",
  mlnUzs: "M UZS",
  onTime: "On time",
  loading: "Loading factory state...",
  retry: "Retry",
  overview: {
    ...UZ.overview,
    metricRisk: "Penalty & defect risk",
    metricRiskSub: "Potential loss across active orders",
    metricGap: "Unaccounted garments",
    metricGapSub: "Sewing vs QC discrepancy",
    metricCash: "Payroll cash gap",
    metricCashSub: "Shortfall on payday week",
    metricStaff: "Attendance",
    metricStaffSub: "Floor operators present today",
    alertButton: "Review rescue options",
    sendReportCta: "Send floor report",
    cashTitle: "Next 4 weeks · Cash inflow vs payroll",
    cashSub: "15-day piece-rate payday weeks highlighted",
    inflowLabel: "Projected inflow ($)",
    outflowLabel: "Payroll & ops ($)",
    gapTag: "Cash gap",
    ordersTitle: "Orders needing attention",
    viewAll: "View all",
  },
  orders: {
    ...UZ.orders,
    all: "All",
    colOrder: "Order",
    colStages: "Cut → Sew → QC → Pack",
    colDelay: "Delay",
    colRisk: "Risk",
    colStatus: "Status",
    panelTitle: "Decision simulator",
    panelSub: "Pick an option to preview saved penalty and net profit",
    scenariosLabel: "3 recommended actions",
    costWord: "Cost",
    savedWord: "Penalty saved",
    netWord: "Net benefit",
    applyBtn: "Apply decision",
    applyingBtn: "Applying...",
    customToggle: "Custom sliders",
    sliderOverlock: "Extra overlock operators",
    sliderOvertime: "Overtime shift (hours)",
    sliderSubcontract: "Partner workshop qty",
    toggleBlocker: "Expedite zipper / fabric blocker",
    beforeAfterDelay: "Delay",
    beforeAfterRisk: "Risk",
    netProfitLabel: "Net saved",
    aiAdviceLabel: "Copilot summary",
    stageCut: "Cut",
    stageSew: "Sew",
    stageQc: "QC",
    stagePack: "Pack",
  },
  brigadir: {
    ...UZ.brigadir,
    feedTitle: "Floor reports",
    feedSub: "Messages sent to @Textile_1_bot sync here automatically",
    emptyTitle: "No reports yet",
    emptySub: "Click a quick scenario on the right or send text / notebook photo below.",
    presetsTitle: "Quick 1-click scenarios",
    presetsSub: "Real Namangan floor reports",
    placeholder: "e.g. 3-patok NMN-2401 sewn 420 polos, 2 overlock absent, QC accepted 340...",
    send: "Send",
    sending: "Parsing...",
    addPhoto: "Ledger photo",
    addAudio: "Voice clip",
    removeFile: "Remove",
    latestReceipt: "Latest parsed report",
    sewVsQc: "Sewn / QC",
    defectLabel: "Defects",
    pieceRateLabel: "Daily piece-rate pay",
    solveInOrders: "Fix in Orders",
    botLiveHint: "Bot active — messages from your phone appear here within 4s",
    fileError: "File must be under 5 MB.",
  },
  cluster: {
    ...UZ.cluster,
    staffTitle: "Floor staffing today",
    staffSub: "Exact operator shortages by specialty",
    presentWord: "present",
    missingWord: "short",
    partnersTitle: "Trusted partner workshops (closed network)",
    partnersSub: "Cluster-verified only — commercial data stays strictly isolated",
    privacyBadge: "Data isolated",
    colPartner: "Partner workshop",
    colSpec: "Specialty",
    colCapacity: "Free capacity",
    colQuality: "Quality",
    colPrice: "Unit rate",
    perDay: "pcs/day",
  },
  toasts: {
    resetDone: "Factory state reset to clean Namangan demo",
    decisionApplied: "Decision applied — order status updated!",
    reportAccepted: "Report processed and dashboard updated",
    newTelegramArrived: "New live report received from Telegram!",
    exportedPdf: "Executive PDF brief downloaded",
    exportedPptx: "10-slide PPTX deck downloaded",
  },
};

export const DICT: Record<LanguageCode, MinimalDictionary> = { uz: UZ, ru: RU, en: EN };

export function fmtNum(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
