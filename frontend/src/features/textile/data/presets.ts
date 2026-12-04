import type { BrigadirMessage, BrigadirPreset, WorkforceRoleMetric } from "../types";

export const NAMANGAN_PRESETS: BrigadirPreset[] = [
  {
    id: "pripiska",
    badgeType: "RED",
    orderCode: "ORD-304",
    shortTag: { uz: "Pripiska + Brak", ru: "Приписка + Брак", en: "Gap + Defect" },
    label: {
      uz: "3-patok: 420 tikildi, OTK 340, 2 overlok yo'q",
      ru: "3-поток: 420 сшито, ОТК 340, нет 2 оверлоков",
      en: "Line 3: 420 sewed, QC 340, 2 overlockers out",
    },
    message:
      "3-patok 420 ta oversize futbolka tikdi, OTKga 340 kirdi, 2 ta overlokchi kelmadi, zamok kutyapmiz.",
  },
  {
    id: "furnitura",
    badgeType: "YELLOW",
    orderCode: "ORD-302",
    shortTag: { uz: "Furnitura", ru: "Фурнитура", en: "Zipper gap" },
    label: {
      uz: "2-liniya: Xudi qora zamok tugadi",
      ru: "2-линия: Кончились молнии на худи",
      en: "Line 2: Hoodie zippers ran out",
    },
    message:
      "2-liniyada 180 ta flis xudi tayyor, lekin qora molniya (zamok) tugadi, 2 soatdan beri to'xtab turibmiz.",
  },
  {
    id: "notebook",
    badgeType: "YELLOW",
    orderCode: "ORD-305",
    shortTag: { uz: "Daftar rasmi", ru: "Фото тетради", en: "Ledger OCR" },
    label: {
      uz: "Daftar skani: Bichish 500 → OTK 410",
      ru: "Тетрадь: Крой 500 → ОТК 410",
      en: "Ledger: Cut 500 → QC 410",
    },
    message:
      "[Daftar rasmi] ORD-305 Sport kostyum: Bichish 500, Tikish 460, OTK 410, 1 ta raspashivkachi yo'q.",
    isNotebookImage: true,
  },
  {
    id: "healthy",
    badgeType: "GREEN",
    orderCode: "ORD-301",
    shortTag: { uz: "Barqaror smena", ru: "В норме", en: "Healthy" },
    label: {
      uz: "1-patok: 310 polo tikildi, OTK 308",
      ru: "1-поток: 310 поло, ОТК 308",
      en: "Line 1: 310 polos, QC 308",
    },
    message:
      "1-patok polo 310 dona tikildi, OTK 308 ta qabul qildi, barcha overlokchi joyida.",
  },
];

export function createInitialWorkforce(): WorkforceRoleMetric[] {
  return [
    {
      id: "overlock",
      role: { uz: "Overlokchi", ru: "Оверлочницы", en: "Overlock Operators" },
      assigned: 14,
      required: 16,
      loadPct: 114,
      status: "RED",
    },
    {
      id: "coverstitch",
      role: { uz: "Raspashivkachi", ru: "Распошивальщицы", en: "Coverstitch Operators" },
      assigned: 9,
      required: 10,
      loadPct: 105,
      status: "YELLOW",
    },
    {
      id: "cutter",
      role: { uz: "Bichuvchi", ru: "Закройщики", en: "Cutters" },
      assigned: 6,
      required: 6,
      loadPct: 84,
      status: "GREEN",
    },
    {
      id: "ironing",
      role: { uz: "Dazmolchi (VTO)", ru: "Утюжильщики (ВТО)", en: "Ironing / Pressing" },
      assigned: 8,
      required: 8,
      loadPct: 91,
      status: "YELLOW",
    },
  ];
}

export function createInitialMessages(): BrigadirMessage[] {
  return [
    {
      id: "msg-init-1",
      sender: "brigadir",
      timestamp: "16:42",
      text: "3-patok 420 ta oversize futbolka tikdi, OTKga 340 kirdi, 2 ta overlokchi kelmadi.",
    },
    {
      id: "msg-init-2",
      sender: "copilot",
      timestamp: "16:42",
      text: {
        uz: "80 dona pripiska/yashirin brak aniqlandi (ORD-304). Rahbar panelida Qizil signal yoqildi.",
        ru: "Выявлено 80 шт. расхождения (приписка/брак) по ORD-304. Включён красный сигнал.",
        en: "80 pcs gap detected on ORD-304. Red alert triggered on executive cockpit.",
      },
      parsedTags: {
        line: "3-patok · ORD-304",
        sewingQty: 420,
        otkQty: 340,
        discrepancyQty: 80,
        missingWorkers: 2,
      },
      pieceRate: {
        verifiedQty: 340,
        totalEarnedUzs: 1530000,
        heldQty: 80,
      },
    },
  ];
}

export function buildNotebookMockSvgDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="150" viewBox="0 0 380 150">
    <rect width="380" height="150" rx="10" fill="#fffef7" stroke="#cbd5e1" stroke-width="2"/>
    <line x1="0" y1="34" x2="380" y2="34" stroke="#bae6fd" stroke-width="1"/>
    <line x1="0" y1="64" x2="380" y2="64" stroke="#bae6fd" stroke-width="1"/>
    <line x1="0" y1="94" x2="380" y2="94" stroke="#bae6fd" stroke-width="1"/>
    <line x1="0" y1="124" x2="380" y2="124" stroke="#bae6fd" stroke-width="1"/>
    <line x1="40" y1="0" x2="40" y2="150" stroke="#fda4af" stroke-width="1.5"/>
    <text x="54" y="24" font-family="monospace" font-size="13" font-weight="bold" fill="#1e293b">SEX DAFTARI · 4-PATOK (ORD-305)</text>
    <text x="54" y="56" font-family="monospace" font-size="12" fill="#0f172a">Bichish: 500  |  Tikish: 460</text>
    <text x="54" y="86" font-family="monospace" font-size="12" fill="#dc2626" font-weight="bold">OTK qabul: 410 (-50 farq!)</text>
    <text x="54" y="116" font-family="monospace" font-size="11" fill="#475569">Izoh: 1 raspashivkachi yo'q</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
