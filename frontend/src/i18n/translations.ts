export type Lang = "uz" | "ru" | "en";

export interface AppTranslations {
  appName: string;
  defaultFactory: string;
  skipToMain: string;
  tabs: {
    control: string;
    floor: string;
  };
  status: {
    RED: string;
    YELLOW: string;
    GREEN: string;
  };
  loading: string;
  retry: string;
  connectError: string;
  kpi: {
    riskyOrders: string;
    ordersCountUnit: string;
    moneyAtRisk: string;
    unaccountedGarments: string;
    piecesUnit: string;
  };
  alert: {
    prefix: string;
    resolveBtn: string;
  };
  orders: {
    title: string;
    all: string;
    problematic: string;
    noneProblematic: string;
    showAll: string;
    delaySuffix: string;
    onTime: string;
  };
  inspector: {
    statusLabel: string;
    noBlocker: string;
    howToSolve: string;
    profitSuffix: string;
    delayTransition: (before: number, after: number) => string;
    riskTransition: (before: string, after: string) => string;
    advicePrefix: string;
    saving: string;
    applyBtn: string;
    onTrackTitle: string;
    onTrackDesc: string;
    openFloorBtn: string;
    simError: string;
    applyError: string;
  };
  bottom: {
    staffTitle: string;
    cashflowTitle: string;
    sufficient: string;
    mlnUnit: string;
    partnersTitle: string;
    activeBadge: string;
    perDayUnit: string;
  };
  seam: {
    cut: string;
    sew: string;
    qc: string;
    pack: string;
    unit: string;
    missingAria: (qty: string) => string;
  };
  floor: {
    managersConnected: (count: number) => string;
    telegramHint: string;
    checkingBot: string;
    checkBot: string;
    openTelegram: string;
    formTitle: string;
    formSub: string;
    textLabel: string;
    placeholder: string;
    photoBtn: string;
    removePhotoAria: string;
    fileTooLarge: string;
    sending: string;
    send: string;
    quickExamples: string;
    recentTitle: string;
    emptyStart: string;
    emptyMiddle: string;
    emptyEnd: string;
    pieceRateLabel: string;
    currencyUzs: string;
    viewOrder: string;
  };
  footer: {
    offlineBadge: string;
    preparing: string;
    pdfBtn: string;
    pptxBtn: string;
  };
  toasts: {
    telegramNew: string;
    discrepancyFound: (line: string) => string;
    reportSaved: string;
    reportFailed: string;
    botCheckError: string;
    decisionApplied: string;
    pdfDownloaded: string;
    pptxDownloaded: string;
    exportFailed: string;
  };
  auth: {
    subtitle: string;
    passwordTab: string;
    telegramTab: string;
    envWarningPrefix: string;
    envWarningBody: string;
    usernameLabel: string;
    passwordLabel: string;
    telegramHintPrefix: string;
    telegramHintMiddle: string;
    telegramHintSuffix: string;
    openBot: string;
    otpLabel: string;
    verifying: string;
    signIn: string;
    footerHint: string;
    genericError: string;
    logoutBtn: string;
  };
}

export const TRANSLATIONS: Record<Lang, AppTranslations> = {
  uz: {
    appName: "Tekstil Yordamchi",
    defaultFactory: "Namangan Trikotaj Fabrikasi",
    skipToMain: "Asosiy qismga o'tish",
    tabs: {
      control: "Boshqaruv",
      floor: "Sex xabari",
    },
    status: {
      RED: "Xavfli",
      YELLOW: "Diqqat",
      GREEN: "Joyida",
    },
    loading: "Yuklanmoqda…",
    retry: "Qayta urinish",
    connectError: "Serverga ulanib bo'lmadi",
    kpi: {
      riskyOrders: "Xavfli buyurtmalar",
      ordersCountUnit: "ta",
      moneyAtRisk: "Jarima va brak xavfi",
      unaccountedGarments: "Hisobda chiqmayotgan kiyim",
      piecesUnit: "dona",
    },
    alert: {
      prefix: "Diqqat:",
      resolveBtn: "Hal qilish",
    },
    orders: {
      title: "Buyurtmalar",
      all: "Hammasi",
      problematic: "Muammoli",
      noneProblematic: "Hamma buyurtmalar joyida, muammoli buyurtma qolmadi.",
      showAll: "Hammasini ko'rish",
      delaySuffix: "kun kechikish",
      onTime: "vaqtida ketadi",
    },
    inspector: {
      statusLabel: "Holat:",
      noBlocker: "Ish me'yorida ketmoqda, to'siq yo'q.",
      howToSolve: "Qanday hal qilamiz",
      profitSuffix: "foyda",
      delayTransition: (before, after) => `Kechikish: ${before} kundan ${after} kunga`,
      riskTransition: (before, after) => `Xavf: $${before} dan $${after} ga`,
      advicePrefix: "Tavsiya:",
      saving: "Saqlanmoqda…",
      applyBtn: "Tasdiqlash va qo'llash",
      onTrackTitle: "Bu buyurtma vaqtida ketadi",
      onTrackDesc: "Boshqa buyurtmani tanlang yoki sexdan yangi xabar kiriting.",
      openFloorBtn: "Sex xabarini ochish",
      simError: "Yechimni hisoblab bo'lmadi, qayta urining",
      applyError: "Qarorni saqlab bo'lmadi, qayta urining",
    },
    bottom: {
      staffTitle: "Bugungi xodimlar",
      cashflowTitle: "Oylik kassasi (4 hafta)",
      sufficient: "Yetarli",
      mlnUnit: "mln",
      partnersTitle: "Ishonchli hamkor sexlar",
      activeBadge: "Faol",
      perDayUnit: "kun",
    },
    seam: {
      cut: "Bichish",
      sew: "Tikish",
      qc: "OTK",
      pack: "Qadoq",
      unit: "ta",
      missingAria: (qty) => `${qty} ta kiyim hisobda yo'q`,
    },
    floor: {
      managersConnected: (count) => `${count} ta menejer ulangan`,
      telegramHint:
        "Telefonda gapirib matnga aylantirib yuboring yoki daftar rasmini tashlang — hamma raqamlar bazada va shu sahifada darrov yangilanadi.",
      checkingBot: "Tekshirilmoqda…",
      checkBot: "Botni tekshirish",
      openTelegram: "Telegramda ochish",
      formTitle: "Sexdan yangi xabar kiritish",
      formSub: "Gapirib matn qilgan xabaringizni kiriting yoki kunlik daftar rasmini yuklang.",
      textLabel: "Sex xabari matni",
      placeholder:
        "Masalan: 3-patok NMN-2401 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta oldi…",
      photoBtn: "Daftar rasmi",
      removePhotoAria: "Rasmni olib tashlash",
      fileTooLarge: "Rasm 5 MB dan kichik bo'lishi kerak.",
      sending: "Tekshirilmoqda…",
      send: "Yuborish",
      quickExamples: "Tez sinab ko'rish:",
      recentTitle: "Oxirgi xabarlar",
      emptyStart: "Hali xabar kelmagan. Yuqoridan misol tanlang yoki",
      emptyMiddle: "ga gapirib matn yuboring.",
      emptyEnd: "",
      pieceRateLabel: "Ishbay haqi:",
      currencyUzs: "so'm",
      viewOrder: "Buyurtmani ko'rish",
    },
    footer: {
      offlineBadge: "Tekstil Yordamchi (Internetsiz ham ishlaydi)",
      preparing: "Tayyorlanmoqda…",
      pdfBtn: "PDF hisobot",
      pptxBtn: "Taqdimot (PPTX)",
    },
    toasts: {
      telegramNew: "Telegramdan yangi xabar keldi",
      discrepancyFound: (line) => `${line}: hisobda farq aniqlandi`,
      reportSaved: "Hisobot bazaga yozildi",
      reportFailed: "Xabar yuborilmadi",
      botCheckError: "Bot tekshiruvida xatolik",
      decisionApplied: "Qaror qo'llandi, buyurtma yangilandi",
      pdfDownloaded: "PDF hisobot yuklab olindi",
      pptxDownloaded: "Taqdimot yuklab olindi",
      exportFailed: "Fayl yuklanmadi",
    },
    auth: {
      subtitle: "Rahbar va menejerlar boshqaruv paneli",
      passwordTab: "Parol bilan",
      telegramTab: "Telegram kod",
      envWarningPrefix: "Diqqat:",
      envWarningBody: "Serverning .env faylida ADMIN_USERNAME va ADMIN_PASSWORD kiritilmagan.",
      usernameLabel: "Login",
      passwordLabel: "Parol",
      telegramHintPrefix: "Bog'langan menejer Telegramda",
      telegramHintMiddle: "ga",
      telegramHintSuffix: "yuborsa, 6 xonali bir martalik kod beradi.",
      openBot: "Telegram botni ochish",
      otpLabel: "6 xonali kod",
      verifying: "Tekshirilmoqda…",
      signIn: "Kirish",
      footerHint: "Parol bilan tizimga kiring (.env dagi ADMIN_USERNAME / ADMIN_PASSWORD).",
      genericError: "Kirishda xatolik yuz berdi.",
      logoutBtn: "Chiqish",
    },
  },

  ru: {
    appName: "Текстиль Помощник",
    defaultFactory: "Наманганская трикотажная фабрика",
    skipToMain: "Перейти к основному содержимому",
    tabs: {
      control: "Управление",
      floor: "Сообщения цеха",
    },
    status: {
      RED: "Риск",
      YELLOW: "Внимание",
      GREEN: "В норме",
    },
    loading: "Загрузка…",
    retry: "Повторить",
    connectError: "Не удалось подключиться к серверу",
    kpi: {
      riskyOrders: "Заказы в риске",
      ordersCountUnit: "шт.",
      moneyAtRisk: "Риск штрафа и брака",
      unaccountedGarments: "Неучтённые изделия",
      piecesUnit: "шт.",
    },
    alert: {
      prefix: "Внимание:",
      resolveBtn: "Решить",
    },
    orders: {
      title: "Заказы",
      all: "Все",
      problematic: "Проблемные",
      noneProblematic: "Все заказы идут по плану, проблемных заказов не осталось.",
      showAll: "Показать все",
      delaySuffix: "дн. задержки",
      onTime: "в срок",
    },
    inspector: {
      statusLabel: "Статус:",
      noBlocker: "Работа идёт в штатном режиме, преград нет.",
      howToSolve: "Как решить проблему",
      profitSuffix: "выгоды",
      delayTransition: (before, after) => `Задержка: с ${before} до ${after} дн.`,
      riskTransition: (before, after) => `Риск: с $${before} до $${after}`,
      advicePrefix: "Совет:",
      saving: "Сохранение…",
      applyBtn: "Подтвердить и применить",
      onTrackTitle: "Этот заказ будет готов в срок",
      onTrackDesc: "Выберите другой заказ слева или отправьте новое сообщение из цеха.",
      openFloorBtn: "Открыть сообщения цеха",
      simError: "Не удалось рассчитать решение, попробуйте снова",
      applyError: "Не удалось сохранить решение, попробуйте снова",
    },
    bottom: {
      staffTitle: "Сотрудники сегодня",
      cashflowTitle: "Касса на месяц (4 недели)",
      sufficient: "Достаточно",
      mlnUnit: "млн",
      partnersTitle: "Надёжные цеха-партнёры",
      activeBadge: "Активен",
      perDayUnit: "день",
    },
    seam: {
      cut: "Крой",
      sew: "Пошив",
      qc: "ОТК",
      pack: "Упаковка",
      unit: "шт.",
      missingAria: (qty) => `${qty} изделий не сходится по учёту`,
    },
    floor: {
      managersConnected: (count) => `Подключено менеджеров: ${count}`,
      telegramHint:
        "Надиктуйте голосом на телефоне или отправьте фото дневника смены — все цифры сразу обновятся в базе и на экране.",
      checkingBot: "Проверка…",
      checkBot: "Проверить бота",
      openTelegram: "Открыть в Telegram",
      formTitle: "Новое сообщение из цеха",
      formSub: "Введите надиктованный текст отчёта или загрузите фото журнала смены.",
      textLabel: "Текст сообщения из цеха",
      placeholder:
        "Например: 3-поток NMN-2401 пошили 420 поло, 2 оверлочницы не вышли, ОТК принял 340…",
      photoBtn: "Фото журнала",
      removePhotoAria: "Удалить фото",
      fileTooLarge: "Размер фото должен быть меньше 5 МБ.",
      sending: "Проверка…",
      send: "Отправить",
      quickExamples: "Быстрая проверка:",
      recentTitle: "Последние сообщения",
      emptyStart: "Сообщений пока нет. Выберите пример выше или отправьте сообщение в",
      emptyMiddle: ".",
      emptyEnd: "",
      pieceRateLabel: "Сдельный заработок:",
      currencyUzs: "сум",
      viewOrder: "Открыть заказ",
    },
    footer: {
      offlineBadge: "Текстиль Помощник (работает и без интернета)",
      preparing: "Подготовка…",
      pdfBtn: "PDF отчёт",
      pptxBtn: "Презентация (PPTX)",
    },
    toasts: {
      telegramNew: "Поступило новое сообщение из Telegram",
      discrepancyFound: (line) => `${line}: обнаружено расхождение учёта`,
      reportSaved: "Отчёт записан в базу",
      reportFailed: "Не удалось отправить сообщение",
      botCheckError: "Ошибка при проверке бота",
      decisionApplied: "Решение применено, заказ обновлён",
      pdfDownloaded: "PDF отчёт скачан",
      pptxDownloaded: "Презентация скачана",
      exportFailed: "Не удалось скачать файл",
    },
    auth: {
      subtitle: "Панель управления для руководителя и менеджеров",
      passwordTab: "По паролю",
      telegramTab: "Код Telegram",
      envWarningPrefix: "Внимание:",
      envWarningBody: "В файле .env сервера не заданы ADMIN_USERNAME и ADMIN_PASSWORD.",
      usernameLabel: "Логин",
      passwordLabel: "Пароль",
      telegramHintPrefix: "Привязанный менеджер может отправить команду в Telegram боту",
      telegramHintMiddle: ":",
      telegramHintSuffix: "— бот выдаст одноразовый 6-значный код.",
      openBot: "Открыть Telegram бота",
      otpLabel: "6-значный код",
      verifying: "Проверка…",
      signIn: "Войти",
      footerHint: "Войдите по логину и паролю (ADMIN_USERNAME / ADMIN_PASSWORD из .env).",
      genericError: "Ошибка при входе в систему.",
      logoutBtn: "Выйти",
    },
  },

  en: {
    appName: "Textile Copilot",
    defaultFactory: "Namangan Knitwear Factory",
    skipToMain: "Skip to main content",
    tabs: {
      control: "Dashboard",
      floor: "Workshop Feed",
    },
    status: {
      RED: "At Risk",
      YELLOW: "Warning",
      GREEN: "On Track",
    },
    loading: "Loading…",
    retry: "Retry",
    connectError: "Could not connect to server",
    kpi: {
      riskyOrders: "Orders at Risk",
      ordersCountUnit: "orders",
      moneyAtRisk: "Penalty & Defect Risk",
      unaccountedGarments: "Unaccounted Garments",
      piecesUnit: "pcs",
    },
    alert: {
      prefix: "Warning:",
      resolveBtn: "Resolve",
    },
    orders: {
      title: "Orders",
      all: "All",
      problematic: "At Risk",
      noneProblematic: "All orders are on track with no remaining issues.",
      showAll: "Show all",
      delaySuffix: "d delay",
      onTime: "on time",
    },
    inspector: {
      statusLabel: "Status:",
      noBlocker: "Production is running smoothly with no blockers.",
      howToSolve: "How to Resolve",
      profitSuffix: "net gain",
      delayTransition: (before, after) => `Delay: ${before}d to ${after}d`,
      riskTransition: (before, after) => `Risk: $${before} to $${after}`,
      advicePrefix: "Advice:",
      saving: "Saving…",
      applyBtn: "Confirm & Apply",
      onTrackTitle: "This order is on track",
      onTrackDesc: "Select another order on the left or submit a new workshop report.",
      openFloorBtn: "Open Workshop Feed",
      simError: "Could not simulate option, please try again",
      applyError: "Could not apply decision, please try again",
    },
    bottom: {
      staffTitle: "Staffing Today",
      cashflowTitle: "Monthly Cashflow (4 weeks)",
      sufficient: "Sufficient",
      mlnUnit: "mln",
      partnersTitle: "Trusted Partner Workshops",
      activeBadge: "Active",
      perDayUnit: "day",
    },
    seam: {
      cut: "Cut",
      sew: "Sew",
      qc: "QC",
      pack: "Pack",
      unit: "pcs",
      missingAria: (qty) => `${qty} garments missing in balance`,
    },
    floor: {
      managersConnected: (count) => `${count} manager(s) connected`,
      telegramHint:
        "Dictate on your phone or upload a ledger photo — numbers update in the database and on this page immediately.",
      checkingBot: "Checking…",
      checkBot: "Check Bot",
      openTelegram: "Open Telegram",
      formTitle: "Submit Workshop Report",
      formSub: "Enter a dictated shift message or upload a daily ledger photo.",
      textLabel: "Workshop report text",
      placeholder:
        "e.g., Line 3 NMN-2401 sewn 420 polos, 2 overlock operators absent, QC passed 340…",
      photoBtn: "Ledger Photo",
      removePhotoAria: "Remove photo",
      fileTooLarge: "Image must be smaller than 5 MB.",
      sending: "Checking…",
      send: "Send",
      quickExamples: "Quick examples:",
      recentTitle: "Recent Messages",
      emptyStart: "No messages yet. Pick an example above or send text to",
      emptyMiddle: ".",
      emptyEnd: "",
      pieceRateLabel: "Piece-rate pay:",
      currencyUzs: "UZS",
      viewOrder: "View Order",
    },
    footer: {
      offlineBadge: "Textile Copilot (Offline Ready)",
      preparing: "Preparing…",
      pdfBtn: "PDF Report",
      pptxBtn: "Deck (PPTX)",
    },
    toasts: {
      telegramNew: "New Telegram message received",
      discrepancyFound: (line) => `${line}: balance discrepancy detected`,
      reportSaved: "Report saved to database",
      reportFailed: "Failed to send message",
      botCheckError: "Error checking Telegram bot",
      decisionApplied: "Decision applied, order updated",
      pdfDownloaded: "PDF report downloaded",
      pptxDownloaded: "Presentation downloaded",
      exportFailed: "Failed to download file",
    },
    auth: {
      subtitle: "Executive & manager production cockpit",
      passwordTab: "With Password",
      telegramTab: "Telegram OTP",
      envWarningPrefix: "Notice:",
      envWarningBody: "ADMIN_USERNAME and ADMIN_PASSWORD are not configured in the server .env file.",
      usernameLabel: "Username",
      passwordLabel: "Password",
      telegramHintPrefix: "A linked manager can message",
      telegramHintMiddle: "on Telegram with",
      telegramHintSuffix: "to receive a one-time 6-digit code.",
      openBot: "Open Telegram bot",
      otpLabel: "6-digit code",
      verifying: "Verifying…",
      signIn: "Sign in",
      footerHint: "Sign in with credentials configured in .env (ADMIN_USERNAME / ADMIN_PASSWORD).",
      genericError: "Sign-in failed.",
      logoutBtn: "Sign out",
    },
  },
};

const EXACT_PHRASES: Record<string, { uz?: string; ru: string; en: string }> = {
  // Factory & products
  "Namangan Trikotaj Fabrikasi": {
    ru: "Наманганская трикотажная фабрика",
    en: "Namangan Knitwear Factory",
  },
  "Erkaklar polo futbolkasi (paxta)": {
    ru: "Мужская футболка-поло (хлопок)",
    en: "Men's Cotton Polo Shirt",
  },
  "Qalin xudi (issiq futer)": {
    ru: "Утеплённое худи (футер)",
    en: "Heavy Fleece Hoodie",
  },
  "Bolalar trikotaj kostyumi": {
    ru: "Детский трикотажный костюм",
    en: "Kids Knitwear Set",
  },
  "Ayollar trikotaj kardigani": {
    ru: "Женский трикотажный кардиган",
    en: "Women's Knit Cardigan",
  },
  "Oddiy paxta futbolka": {
    ru: "Базовая хлопковая футболка",
    en: "Basic Cotton T-Shirt",
  },
  "Erkaklar sport shimi": {
    ru: "Мужские спортивные брюки",
    en: "Men's Jogger Pants",
  },
  "Ayollar uy kiyimi (pijama)": {
    ru: "Женский домашний комплект (пижама)",
    en: "Women's Loungewear Set (Pajamas)",
  },
  "Maktab polo ko'ylagi": {
    ru: "Школьная рубашка-поло",
    en: "School Polo Shirt",
  },

  // Clients
  "Rossiyalik xaridor (Volga Retail)": {
    ru: "Покупатель из России (Volga Retail)",
    en: "Russian Buyer (Volga Retail)",
  },
  "Wildberries buyurtmachisi (Qozog'iston)": {
    ru: "Заказчик Wildberries (Казахстан)",
    en: "Wildberries Buyer (Kazakhstan)",
  },
  "ArtSoft Klasteri (xizmatga tikish)": {
    ru: "Кластер ArtSoft (пошив CMT)",
    en: "ArtSoft Cluster (CMT)",
  },
  "Olmaota do'konlar tarmog'i": {
    ru: "Сеть магазинов Алматы",
    en: "Almaty Retail Chain",
  },
  "Ozon buyurtmachisi (Rossiya)": {
    ru: "Заказчик Ozon (Россия)",
    en: "Ozon Buyer (Russia)",
  },
  "Toshkent sport bozori (xizmatga tikish)": {
    ru: "Ташкентский спорт-рынок (пошив CMT)",
    en: "Tashkent Sports Market (CMT)",
  },
  "Yevropa buyurtmachisi (Polsha)": {
    ru: "Европейский заказчик (Польша)",
    en: "European Buyer (Poland)",
  },
  "Namangan klasteri (xizmatga tikish)": {
    ru: "Наманганский кластер (пошив CMT)",
    en: "Namangan Cluster (CMT)",
  },

  // Skills
  "Overlok ustasi": { ru: "Мастер оверлока", en: "Overlock operator" },
  "Overlok ustasi (chet tikuvchi)": {
    ru: "Мастер оверлока (обмётка)",
    en: "Overlock operator",
  },
  "Raspashivka ustasi": { ru: "Мастер распошива", en: "Coverstitch operator" },
  "Raspashivka ustasi (etak-yeng)": {
    ru: "Мастер распошива (подгибка)",
    en: "Coverstitch operator",
  },
  "Bichuvchi": { ru: "Закройщик", en: "Fabric cutter" },
  "Bichuvchi (mato kesish ustasi)": {
    ru: "Закройщик (раскрой ткани)",
    en: "Fabric cutter",
  },
  "Dazmol va qadoqlash xodimi": {
    ru: "Сотрудник ВТО и упаковки",
    en: "Ironing & packing staff",
  },

  // 4-week cashflow labels
  "1-hafta (4–10 dekabr)": {
    ru: "1-я неделя (4–10 дек.)",
    en: "Week 1 (Dec 4–10)",
  },
  "2-hafta (11–17 dek · Oylik kuni)": {
    ru: "2-я неделя (11–17 дек. · Зарплата)",
    en: "Week 2 (Dec 11–17 · Payday)",
  },
  "3-hafta (18–24 dekabr)": {
    ru: "3-я неделя (18–24 дек.)",
    en: "Week 3 (Dec 18–24)",
  },
  "4-hafta (25–31 dek · Oylik kuni)": {
    ru: "4-я неделя (25–31 дек. · Зарплата)",
    en: "Week 4 (Dec 25–31 · Payday)",
  },

  // Subcontractors
  "Chortoq Trikotaj Sexi": {
    ru: "Чартакский трикотажный цех",
    en: "Chortoq Knitwear Workshop",
  },
  "Chortoq Trikotaj Sehi": {
    uz: "Chortoq Trikotaj Sexi",
    ru: "Чартакский трикотажный цех",
    en: "Chortoq Knitwear Workshop",
  },
  "Kosonsoy Tikuv Sexi": {
    ru: "Касансайский швейный цех",
    en: "Kosonsoy Sewing Workshop",
  },
  "Kosonsoy Tikuv Sehi": {
    uz: "Kosonsoy Tikuv Sexi",
    ru: "Касансайский швейный цех",
    en: "Kosonsoy Sewing Workshop",
  },
  "Davlatobod Bolalar Kiyimi Sexi": {
    ru: "Давлатабадский цех детской одежды",
    en: "Davlatobod Kids Apparel Workshop",
  },
  "Davlatobod Bolalar Kiyimi Sehi": {
    uz: "Davlatobod Bolalar Kiyimi Sexi",
    ru: "Давлатабадский цех детской одежды",
    en: "Davlatobod Kids Apparel Workshop",
  },

  // Scenario titles
  "1-liniyadan yordamga tikuvchi o'tkazish (eng arzon yo'l)": {
    ru: "Перебросить швей с 1-й линии на помощь (самый дешёвый путь)",
    en: "Reallocate sewers from Line 1 to assist (lowest cost)",
  },
  "Kechqurun +3.5 soat qo'shimcha ishlash (smena uzaytirish)": {
    ru: "Вечерняя сверхурочная смена +3.5 часа",
    en: "Run +3.5h evening overtime shift",
  },
  "Bir qismini ishonchli hamkor sexga berish": {
    ru: "Передать часть объёма надёжному цеху-партнёру",
    en: "Subcontract part of the batch to a trusted partner",
  },
  "Bir qismini ishonchli hamkor sehga berish": {
    uz: "Bir qismini ishonchli hamkor sexga berish",
    ru: "Передать часть объёма надёжному цеху-партнёру",
    en: "Subcontract part of the batch to a trusted partner",
  },

  // Presets
  "3-patok: Tikuvchilar 420 ta dedi, OTK 340 ta oldi": {
    ru: "3-поток: швеи заявили 420 шт., ОТК принял 340 шт.",
    en: "Line 3: Sewing reported 420 pcs, QC accepted 340 pcs",
  },
  "2-liniya: Xudiga zamok tugab qoldi": {
    ru: "2-линия: закончились молнии для худи",
    en: "Line 2: Zippers ran out for hoodies",
  },
  "4-patok: Bolalar kostyumida 35 ta brak chiqdi": {
    ru: "4-поток: по детским костюмам выявлено 35 ед. брака",
    en: "Line 4: 35 defects detected on kids knitwear sets",
  },
  "1-liniya: Kunlik daftar (ish joyida, bo'sh kuch bor)": {
    ru: "1-линия: дневной журнал (всё в норме, есть резерв)",
    en: "Line 1: Daily ledger (on track, spare capacity available)",
  },

  // Blockers
  "2 ta overlokchi va 1 ta raspashivkachi ishga kelmadi; 80 ta kiyim hisobda chiqmayapti": {
    ru: "Не вышли 2 оверлочницы и 1 распошивальщица; 80 изделий не сходятся по учёту",
    en: "2 overlock and 1 coverstitch operators absent; 80 garments unaccounted",
  },
  "Zamok tugab qolgan, yangi partiya 1 kun kechikyapti": {
    ru: "Закончились молнии, новая партия задерживается на 1 день",
    en: "Zippers ran out; next supply batch delayed by 1 day",
  },
  "1 ta raspashivkachi yetishmayapti, tezlik sal tushgan": {
    ru: "Не хватает 1 распошивальщицы, темп немного снизился",
    en: "1 coverstitch operator short; line pace slightly slowed",
  },
  "Zamok, tugma yoki birka tugab qolgan": {
    ru: "Закончились молнии, пуговицы или бирки",
    en: "Zippers, buttons, or labels ran out",
  },
  "Mato rangi har xil chiqqan (raznoton) — bichish to'xtagan": {
    ru: "Обнаружен разнотон ткани — раскрой остановлен",
    en: "Fabric shade mismatch (raznoton) — cutting paused",
  },
  "Bo'yoqxonadan (krasilka) mato kechikyapti": {
    ru: "Задержка поставки ткани из красильного цеха",
    en: "Fabric delivery delayed from dye house",
  },
  "Dazmol va qadoqlash stolida kiyim yig'ilib qolgan": {
    ru: "Готовые изделия скопились на участке утюжки и упаковки",
    en: "Finished garments piling up at ironing and packing",
  },
  "TELEGRAM_BOT_TOKEN .env da kiritilmagan (simulyator rejimi faol).": {
    ru: "TELEGRAM_BOT_TOKEN не задан в .env (активен режим симулятора).",
    en: "TELEGRAM_BOT_TOKEN is not set in .env (simulator mode active).",
  },
  "Telegram xabari muvaffaqiyatli tahlil qilindi.": {
    ru: "Сообщение из Telegram успешно обработано.",
    en: "Telegram message successfully processed.",
  },
  "Qayta ishlanadigan xabar topilmadi.": {
    ru: "Новых сообщений для обработки не найдено.",
    en: "No new messages found to process.",
  },
  "[Daftar rasmi yuklandi]": {
    ru: "[Загружено фото журнала]",
    en: "[Ledger photo uploaded]",
  },
  "Daftar rasmi yuborildi (Telegram)": {
    ru: "Отправлено фото журнала (Telegram)",
    en: "Ledger photo sent (Telegram)",
  },
  "Brigadir (Namangan)": {
    ru: "Бригадир (Наманган)",
    en: "Supervisor (Namangan)",
  },
  "Akmal (3-patok brigadiri)": {
    ru: "Акмал (бригадир 3-го потока)",
    en: "Akmal (Line 3 supervisor)",
  },
  "Dilshod (2-liniya ustasi)": {
    ru: "Дилшод (мастер 2-й линии)",
    en: "Dilshod (Line 2 lead)",
  },
  "Gulnora (4-patok brigadiri)": {
    ru: "Гульнора (бригадир 4-го потока)",
    en: "Gulnora (Line 4 supervisor)",
  },
  "Sardor (1-liniya brigadiri)": {
    ru: "Сардор (бригадир 1-й линии)",
    en: "Sardor (Line 1 supervisor)",
  },
  "3-patok NMN-2401: bugun 420 ta polo tikdik, lekin 2 ta overlokchi kelmadi. OTK faqat 340 tasini qabul qildi, 15 tasi qayta tikishga ketdi.": {
    ru: "3-й поток NMN-2401: сегодня пошили 420 поло, но не вышли 2 оверлочницы. ОТК принял только 340 шт., 15 ушли на переделку.",
    en: "Line 3 NMN-2401: sewn 420 polos today, but 2 overlock operators were absent. QC accepted only 340 pcs, 15 went to rework.",
  },
  "2-liniya NMN-2402 xudida zamok tugadi, 180 ta kiyim yarim tayyor turibdi. Bugun 160 ta tikildi, 155 ta OTK o'tdi, 1 ta raspashivkachi chiqmadi.": {
    ru: "2-я линия NMN-2402: закончились молнии для худи, 180 изд. в полуготовом виде. Сегодня пошито 160 шт., ОТК прошли 155 шт., 1 распошивальщица не вышла.",
    en: "Line 2 NMN-2402: hoodie zippers ran out, 180 garments half-finished. Today 160 pcs sewn, 155 passed QC, 1 coverstitch operator absent.",
  },
  "4-patok NMN-2403 bolalar kostyumi: 480 ta tikildi, 35 ta chok braki qayta tikishga ketdi, 430 ta OTK qabul qildi, 320 ta qadoqlandi.": {
    ru: "4-й поток NMN-2403 детский костюм: пошито 480 шт., 35 ед. брака шва ушли на переделку, ОТК принял 430 шт., упаковано 320 шт.",
    en: "Line 4 NMN-2403 kids set: 480 pcs sewn, 35 seam defects went to rework, QC accepted 430 pcs, 320 pcs packed.",
  },
  "Kunlik daftar (4-dekabr): 1-liniya NMN-2405 640 ta futbolka bichildi, 620 ta tikildi, 615 ta OTK o'tdi, 5 ta brak, 600 ta qadoqlandi.": {
    ru: "Дневной журнал (4 декабря): 1-я линия NMN-2405 раскроено 640 футболок, пошито 620 шт., ОТК прошли 615 шт., брак 5 шт., упаковано 600 шт.",
    en: "Daily ledger (Dec 4): Line 1 NMN-2405 640 T-shirts cut, 620 sewn, 615 passed QC, 5 defects, 600 packed.",
  },
  "Login yoki parol noto'g'ri.": {
    ru: "Неверный логин или пароль.",
    en: "Invalid username or password.",
  },
  "Kod noto'g'ri yoki muddati tugagan.": {
    ru: "Неверный или просроченный код.",
    en: "Invalid or expired code.",
  },
  "Avval tizimga kiring.": {
    ru: "Сначала войдите в систему.",
    en: "Please sign in first.",
  },
  ".env faylda ADMIN_USERNAME va ADMIN_PASSWORD kiritilmagan.": {
    ru: "В файле .env не указаны ADMIN_USERNAME и ADMIN_PASSWORD.",
    en: "ADMIN_USERNAME and ADMIN_PASSWORD are not set in .env.",
  },
  "Kirishda xatolik yuz berdi.": {
    ru: "Ошибка при входе в систему.",
    en: "Sign-in failed.",
  },
  "Chiqishda xatolik yuz berdi.": {
    ru: "Ошибка при выходе из системы.",
    en: "Sign-out failed.",
  },
};

function formatLineId(raw: string, lang: Lang): string {
  const m = raw.trim().match(/^(\d+)\s*-\s*(patok|liniya)$/i);
  if (!m) {
    return raw;
  }
  const num = m[1];
  const kind = m[2].toLowerCase();
  if (lang === "ru") {
    return kind === "patok" ? `${num}-й поток` : `${num}-я линия`;
  }
  if (lang === "en") {
    return `Line ${num}`;
  }
  return `${num}-${kind}`;
}

function normalizeUzSehToSex(text: string): string {
  return text
    .replace(/\bSehda\b/g, "Sexda")
    .replace(/\bsehda\b/g, "sexda")
    .replace(/\bSehdan\b/g, "Sexdan")
    .replace(/\bsehdan\b/g, "sexdan")
    .replace(/\bSehlar\b/g, "Sexlar")
    .replace(/\bsehlar\b/g, "sexlar")
    .replace(/\bsehlari\b/g, "sexlari")
    .replace(/\bsehlarida\b/g, "sexlarida")
    .replace(/\bSehi\b/g, "Sexi")
    .replace(/\bsehi\b/g, "sexi")
    .replace(/\bsehiga\b/g, "sexiga")
    .replace(/\bsehga\b/g, "sexga")
    .replace(/\bSeh\b/g, "Sex")
    .replace(/\bseh\b/g, "sex");
}

function replaceLineTokens(text: string, lang: Lang): string {
  return text.replace(/\b(\d+)\s*-\s*(patok|liniya)\b/gi, (_, num: string, kind: string) =>
    formatLineId(`${num}-${kind}`, lang)
  );
}

function translateDynamicPatterns(text: string, lang: Lang): string | null {
  // 1. Pripiska / balance discrepancy alert
  let m = text.match(
    /^(.+?)\s*\(([^)]+)\)\s*da hisob chiqmayapti:\s*tikuvchilar\s*(\d+)\s*ta\s*tikdik degan,\s*lekin OTK va brak bilan jami\s*(\d+)\s*ta chiqdi\s*[—–-]\s*(\d+)\s*ta kiyim qayerda\?.*$/i
  );
  if (m) {
    const [, line, order, sewn, tot, gap] = m;
    const lineLoc = formatLineId(line, lang);
    return lang === "ru"
      ? `На участке ${lineLoc} (${order}) не сходится учёт: швеи заявили ${sewn} шт., а с ОТК и браком вышло ${tot} шт. — где ${gap} изд.? (Скрытый брак или приписка!)`
      : `${lineLoc} (${order}) has a balance mismatch: sewing reported ${sewn} pcs, while QC + defects total ${tot} pcs — where are ${gap} garments? (Hidden defects or over-reporting!)`;
  }

  // 2. Cutting starvation alert
  m = text.match(
    /^(.+?)\s*\(([^)]+)\):\s*bichilgan matodan\s*\((\d+)\s*ta\)\s*ko'ra tikilgani\s*\((\d+)\s*ta\)\s*(\d+)\s*taga ko'p chiqyapti.*$/i
  );
  if (m) {
    const [, line, order, cut, sewn, diff] = m;
    const lineLoc = formatLineId(line, lang);
    return lang === "ru"
      ? `${lineLoc} (${order}): пошито (${sewn} шт.) больше, чем раскроено (${cut} шт.), на ${diff} шт. — проверьте учёт раскроя!`
      : `${lineLoc} (${order}): sewn (${sewn} pcs) exceeds cut (${cut} pcs) by ${diff} pcs — verify cutting ledger!`;
  }

  // 3. Material blocker alert
  m = text.match(
    /^(.+?)\s*\(([^)]+)\)\s*to'xtab qolish xavfida:\s*(.+?)\.\s*Agar tezlashmasa\s*([\d.]+)\s*kun kechikadi\.?$/i
  );
  if (m) {
    const [, line, order, reason, delay] = m;
    const lineLoc = formatLineId(line, lang);
    const reasonLoc = translateText(reason, lang);
    return lang === "ru"
      ? `${lineLoc} (${order}) под угрозой остановки: ${reasonLoc}. Без ускорения задержка составит ${delay} дн.`
      : `${lineLoc} (${order}) risks halting: ${reasonLoc}. Without action, delivery slips by ${delay} days.`;
  }

  // 4. Packing bottleneck alert
  m = text.match(
    /^(.+?)\s*\(([^)]+)\):\s*tayyor bo'lgan\s*(\d+)\s*ta kiyim dazmol va qadoqlash stolida qolib ketgan.*$/i
  );
  if (m) {
    const [, line, order, qty] = m;
    const lineLoc = formatLineId(line, lang);
    return lang === "ru"
      ? `${lineLoc} (${order}): ${qty} готовых изделий скопились на утюжке и упаковке — не хватает упаковщиков.`
      : `${lineLoc} (${order}): ${qty} finished garments are stalled at ironing and packing — more packers needed.`;
  }

  // 5. Packing blocker description
  m = text.match(
    /^Tikib bo'lingan\s*(\d+)\s*ta kiyim dazmol va qadoqlashni kutib yotibdi$/i
  );
  if (m) {
    const [, qty] = m;
    return lang === "ru"
      ? `${qty} сшитых изделий ожидают утюжки и упаковки`
      : `${qty} sewn garments waiting for ironing and packing`;
  }

  // 6. Scenario descriptions
  m = text.match(
    /^Ishi bemalol ketayotgan 1-liniyadan\s*(\d+)\s*ta overlokchi va\s*(\d+)\s*ta raspashivkachini\s*(.+?)\s*ga yordamga qo'yish\s*\(\+1\.5 soat ishlash\)\.\s*Buyurtma\s*([\d.]+)\s*kun tezroq bitadi\.?$/i
  );
  if (m) {
    const [, ov, ra, line, days] = m;
    const lineLoc = formatLineId(line, lang);
    return lang === "ru"
      ? `Перевести с незагруженной 1-й линии ${ov} оверлочниц и ${ra} распошивальщиц на помощь в ${lineLoc} (+1.5 ч работы). Заказ будет готов на ${days} дн. быстрее.`
      : `Move ${ov} overlock and ${ra} coverstitch operators from spare capacity on Line 1 to assist ${lineLoc} (+1.5h shift). Finishes ${days}d earlier.`;
  }

  m = text.match(
    /^(.+?)\s*jamoasi\s*(\d+)\s*kun kechqurun 3\.5 soat ko'proq ishlaydi va OTK har kuni sanab boradi\.\s*\$([\d,.]+)\s*sarflab,\s*\$([\d,.]+)\s*jarimadan qutulasiz\.?$/i
  );
  if (m) {
    const [, line, days, cost, saved] = m;
    const lineLoc = formatLineId(line, lang);
    return lang === "ru"
      ? `Бригада ${lineLoc} работает по 3.5 часа сверхурочно ${days} дн. с ежедневным учётом ОТК. Затратив $${cost}, вы избежите штрафа $${saved}.`
      : `${lineLoc} team works +3.5h evening overtime for ${days}d with daily QC audit. Spend $${cost} to save $${saved} in penalties.`;
  }

  m = text.match(
    /^O'zimiz tekshirgan Chortoq\/Kosonsoy hamkor se[hx]iga\s*(\d+)\s*ta kiyimni tikishga berish\s*\(sifat 98%\+\)\.\s*Shu bilan\s*([\d.]+)\s*kun vaqt yutasiz\.?$/i
  );
  if (m) {
    const [, qty, days] = m;
    return lang === "ru"
      ? `Передать ${qty} изд. на пошив проверенному партнёрскому цеху в Чартаке/Касансае (качество 98%+). Экономия времени: ${days} дн.`
      : `Subcontract ${qty} pcs to verified partner workshops in Chortoq/Kosonsoy (98%+ AQL). Saves ${days} days.`;
  }

  // 7. Simulation AI Decision fallback summaries
  m = text.match(
    /^Zo'r yechim!\s*(.+?)\s*dagi\s*(.+?)\s*buyurtmasi\s*([\d.]+)\s*kun tezroq bitadi va\s*(.+?)\.\s*\$([\d,.]+)\s*sarflab,\s*\$([\d,.]+)\s*jarimadan qutulasiz\s*[—–-]\s*yonimizda\s*\+\$([\d,.]+)\s*sof foyda qoladi\.?$/i
  );
  if (m) {
    const [, line, prod, days, stWord, cost, saved, net] = m;
    const lineLoc = formatLineId(line, lang);
    const prodLoc = translateText(prod, lang);
    const stLoc =
      stWord.includes("Yashil") || stWord.includes("ulguradi")
        ? lang === "ru"
          ? "успеет в срок (В норме)"
          : "finishes on time (On Track)"
        : stWord.includes("Sariq")
          ? lang === "ru"
            ? "риск заметно снизится (Внимание)"
            : "risk drops noticeably (Warning)"
          : lang === "ru"
            ? "ещё остаётся задержка (Риск)"
            : "delay still remains (At Risk)";
    return lang === "ru"
      ? `Отличное решение! Заказ «${prodLoc}» (${lineLoc}) будет готов на ${days} дн. быстрее и ${stLoc}. При затратах $${cost} вы избежите штрафа $${saved} — чистая выгода +$${net}.`
      : `Great option! ${prodLoc} on ${lineLoc} finishes ${days}d faster and ${stLoc}. Spending $${cost} avoids $${saved} in penalties — +$${net} net profit saved.`;
  }

  m = text.match(
    /^Buyurtma\s*([\d.]+)\s*kun tezlashadi,\s*lekin qo'shimcha xarajat\s*\(\$([\d,.]+)\)\s*jarimadan\s*\(\$([\d,.]+)\)\s*qimmat tushyapti\.\s*Yaxshisi\s*'([^']+)'\s*yo'lini sinab ko'ring\.?$/i
  );
  if (m) {
    const [, days, cost, saved, bestTitle] = m;
    const bestLoc = translateText(bestTitle, lang);
    return lang === "ru"
      ? `Заказ ускорится на ${days} дн., но затраты ($${cost}) выше штрафа ($${saved}). Лучше выберите вариант «${bestLoc}».`
      : `The order finishes ${days}d faster, but extra cost ($${cost}) exceeds the penalty ($${saved}). Try "${bestLoc}" instead.`;
  }

  m = text.match(
    /^Hozirgi sozlamalar bilan buyurtma hali tezlashmadi\.\s*Eng foydali yo'l sifatida\s*'([^']+)'\s*tugmasini bosib ko'ring\.?$/i
  );
  if (m) {
    const [, bestTitle] = m;
    const bestLoc = translateText(bestTitle, lang);
    return lang === "ru"
      ? `При текущих параметрах срок пока не ускорился. Попробуйте самый выгодный вариант: «${bestLoc}».`
      : `With current settings the timeline has not improved yet. Try the highest-ROI option: "${bestLoc}".`;
  }

  // 8. Parsed brigadir report summary
  m = text.match(
    /^(.+?)\s*\(([^)]+)\):\s*(\d+)\s*ta tikildi,\s*shundan\s*(\d+)\s*tasi OTKdan o'tdi,\s*(\d+)\s*tasi brak\.\s*Bugungi ishbay haqi:\s*([\d\s]+)\s*so'm\.(.*)$/i
  );
  if (m) {
    const [, line, order, sewn, qc, def, pay, rest] = m;
    const lineLoc = formatLineId(line, lang);
    const gapMatch = rest.match(/Diqqat:\s*(\d+)\s*ta kiyim hisobda chiqmayapti/i);
    const gapNote = gapMatch
      ? lang === "ru"
        ? ` Внимание: ${gapMatch[1]} изд. не сходятся по учёту (возможен скрытый брак или приписка)!`
        : ` Alert: ${gapMatch[1]} garments unaccounted (possible hidden defect or over-reporting)!`
      : "";
    return lang === "ru"
      ? `${lineLoc} (${order}): пошито ${sewn} шт., ОТК принял ${qc} шт., брак ${def} шт. Сдельный заработок: ${pay.trim()} сум.${gapNote}`
      : `${lineLoc} (${order}): ${sewn} pcs sewn, ${qc} passed QC, ${def} defects. Piece-rate pay: ${pay.trim()} UZS.${gapNote}`;
  }

  // 9. Telegram sync summary
  m = text.match(/^(\d+)\s*ta hisobot va\s*(\d+)\s*ta Telegram javobi qayta ishlandi\.$/i);
  if (m) {
    const [, reps, replies] = m;
    return lang === "ru"
      ? `Обработано отчётов: ${reps}, отправлено ответов в Telegram: ${replies}.`
      : `Processed ${reps} report(s) and sent ${replies} Telegram reply(s).`;
  }

  return null;
}

const TOKEN_MAP: Array<[RegExp, string, string]> = [
  [/\boverlokchi\b/gi, "оверлочницы", "overlock operator(s)"],
  [/\braspashivkachi\b/gi, "распошивальщицы", "coverstitch operator(s)"],
  [/\bbichuvchi\b/gi, "закройщик", "cutter"],
  [/\bdazmolchi\b/gi, "утюжильщик", "ironer"],
  [/\bta\b/gi, "шт.", "pcs"],
  [/\bkun\b/gi, "дн.", "days"],
  [/\bsoat\b/gi, "ч.", "hrs"],
  [/\bso'm\b/gi, "сум", "UZS"],
  [/\bbuyurtma\b/gi, "заказ", "order"],
  [/\bkechikish\b/gi, "задержка", "delay"],
  [/\bkechikyapti\b/gi, "задерживается", "delayed"],
  [/\bbrak\b/gi, "брак", "defects"],
  [/\bqayta tikish\b/gi, "переделка", "rework"],
  [/\bishga kelmadi\b/gi, "не вышли на смену", "absent"],
  [/\byetishmayapti\b/gi, "не хватает", "shortage"],
  [/\bzamok\b/gi, "молния", "zipper"],
  [/\bmato\b/gi, "ткань", "fabric"],
  [/\bfurnitura\b/gi, "фурнитура", "trims"],
  [/\bdazmol\b/gi, "утюжка", "ironing"],
  [/\bqadoqlash\b/gi, "упаковка", "packing"],
  [/\bse[hx]\b/gi, "цех", "workshop"],
  [/\bse[hx]ga\b/gi, "в цех", "to workshop"],
  [/\bfoyda\b/gi, "выгода", "profit"],
  [/\bjarima\b/gi, "штраф", "penalty"],
  [/\bxarajat\b/gi, "затраты", "cost"],
  [/\bishbay\b/gi, "сдельная", "piece-rate"],
  [/\byashirin\b/gi, "скрытый", "hidden"],
  [/\btezroq\b/gi, "быстрее", "faster"],
];

export function translateText(text: string, lang: Lang): string {
  if (!text) {
    return text;
  }
  const trimmed = text.trim();

  if (lang === "uz") {
    const exactUz = EXACT_PHRASES[trimmed]?.uz;
    return normalizeUzSehToSex(exactUz ?? text);
  }

  // Case-insensitive exact lookup
  const exact = EXACT_PHRASES[trimmed];
  if (exact) {
    return exact[lang];
  }
  const lowerMatch = Object.entries(EXACT_PHRASES).find(
    ([k]) => k.toLowerCase() === trimmed.toLowerCase()
  );
  if (lowerMatch) {
    return lowerMatch[1][lang];
  }

  // Pattern-based exact dynamic backend templates
  const patterned = translateDynamicPatterns(trimmed, lang);
  if (patterned) {
    return patterned;
  }

  // Line token & fallback phrase/keyword translation for any live LLM response
  if (text.includes(";")) {
    const parts = text.split(";").map((part) => translateText(part.trim(), lang));
    return parts.join("; ");
  }

  let mSingle = trimmed.match(/^(\d+)\s*ta overlokchi ishga kelmadi$/i);
  if (mSingle) {
    return lang === "ru"
      ? `${mSingle[1]} оверлочниц(ы) не вышли на работу`
      : `${mSingle[1]} overlock operator(s) absent`;
  }
  mSingle = trimmed.match(/^(\d+)\s*ta raspashivkachi ishga kelmadi$/i);
  if (mSingle) {
    return lang === "ru"
      ? `${mSingle[1]} распошивальщиц(ы) не вышли на работу`
      : `${mSingle[1]} coverstitch operator(s) absent`;
  }

  let out = replaceLineTokens(text, lang);
  for (const [pattern, ruWord, enWord] of TOKEN_MAP) {
    out = out.replace(pattern, lang === "ru" ? ruWord : enWord);
  }
  return out;
}
