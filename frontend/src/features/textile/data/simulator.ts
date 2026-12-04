import type {
  BrigadirMessage,
  IngestInput,
  PripiskaAlert,
  SimulationOutcome,
  SimulationParams,
  TextileDashboardData,
  TextileOrder,
  TrafficLight,
  WhatIfPresetScenario,
  WorkforceRoleMetric,
} from "../types";
import {
  createInitialOrders,
  createInitialSubcontractors,
  createRiskTimeline,
} from "./orders";
import {
  buildNotebookMockSvgDataUrl,
  createInitialMessages,
  createInitialWorkforce,
} from "./presets";

export const WHAT_IF_SCENARIOS: WhatIfPresetScenario[] = [
  {
    id: "absent-3",
    kind: "stress",
    targetOrderId: "ord-301",
    title: {
      uz: "Tikuv sexida 3 nafar xodim chiqmadi",
      ru: "В швейном цехе не вышли 3 сотрудника",
      en: "3 sewing operators absent today",
    },
    subtitle: {
      uz: "1-patok (Polo) darhol xavf zonasiga tushadi",
      ru: "1-поток (Поло) сразу попадёт в зону риска",
      en: "Line 1 (Polo) shifts into delay risk",
    },
    params: {
      absentWorkers: 3,
      volumeDeltaPct: 0,
      extraOverlock: 0,
      overtimeHours: 0,
      subcontractQty: 0,
    },
  },
  {
    id: "volume-30",
    kind: "stress",
    targetOrderId: "ord-301",
    title: {
      uz: "Buyurtma hajmi +30% oshdi",
      ru: "Объём заказа вырос на +30%",
      en: "Order volume increased +30%",
    },
    subtitle: {
      uz: "SMV yuklamasi va oylik kassa bosimi ortadi",
      ru: "Растёт нагрузка SMV и кассовый разрыв",
      en: "SMV capacity & payroll pressure jump",
    },
    params: {
      absentWorkers: 0,
      volumeDeltaPct: 30,
      extraOverlock: 0,
      overtimeHours: 0,
      subcontractQty: 0,
    },
  },
  {
    id: "rescue-transfer",
    kind: "rescue",
    targetOrderId: "ord-304",
    title: {
      uz: "7-patokdan 2 xodim + 4 soat smena",
      ru: "2 оверлока с 7-потока + 4ч смена",
      en: "Move 2 from Line 7 + 4h overtime",
    },
    subtitle: {
      uz: "ORD-304 Qizildan Yashilga qaytadi",
      ru: "ORD-304 возвращается в зелёный статус",
      en: "ORD-304 recovers to Green status",
    },
    params: {
      absentWorkers: 0,
      volumeDeltaPct: 0,
      extraOverlock: 2,
      overtimeHours: 4,
      subcontractQty: 0,
    },
  },
  {
    id: "rescue-subcontract",
    kind: "rescue",
    targetOrderId: "ord-302",
    title: {
      uz: "300 donani Pop sexiga o'tkazish",
      ru: "Передать 300 шт. в цех Пап",
      en: "Subcontract 300 pcs to Pop plant",
    },
    subtitle: {
      uz: "2-patok xudi jarimasini to'liq yopadi",
      ru: "Снимает экспортный штраф по худи",
      en: "Eliminates hoodie export penalty",
    },
    params: {
      absentWorkers: 0,
      volumeDeltaPct: 0,
      extraOverlock: 0,
      overtimeHours: 2,
      subcontractQty: 300,
    },
  },
];

export function createBaselineSimulationParams(orderId: string): SimulationParams {
  return {
    orderId,
    activeScenarioId: null,
    absentWorkers: 0,
    volumeDeltaPct: 0,
    extraOverlock: 0,
    overtimeHours: 0,
    subcontractQty: 0,
  };
}

export function recomputeDashboardMetrics(
  orders: TextileOrder[],
  workforce: WorkforceRoleMetric[],
  messages: BrigadirMessage[],
  pripiskaAlert: PripiskaAlert
): TextileDashboardData {
  const totalMoneyAtRiskUsd = orders.reduce((sum, o) => sum + o.moneyAtRiskUsd, 0);
  const payrollShortfallMlnUzs = Number(
    orders.reduce((sum, o) => sum + o.payrollShortfallMlnUzs, 0).toFixed(1)
  );
  const avgWorkforceLoadPct = Math.round(
    workforce.reduce((sum, w) => sum + w.loadPct, 0) / Math.max(1, workforce.length)
  );

  return {
    factoryName: "Namangan Sex #3",
    totalMoneyAtRiskUsd,
    payrollShortfallMlnUzs,
    nextPayrollDays: 4,
    avgWorkforceLoadPct,
    redOrdersCount: orders.filter((o) => o.status === "RED").length,
    yellowOrdersCount: orders.filter((o) => o.status === "YELLOW").length,
    greenOrdersCount: orders.filter((o) => o.status === "GREEN").length,
    missingOperatorsCount: workforce.reduce(
      (sum, w) => sum + Math.max(0, w.required - w.assigned),
      0
    ),
    idleLinesCount: 1,
    pripiskaAlert,
    orders,
    riskTimeline: createRiskTimeline(Math.max(500, totalMoneyAtRiskUsd)),
    workforce,
    subcontractors: createInitialSubcontractors(),
    messages,
    dataSourceMode: "deterministic-fallback",
  };
}

export function createInitialDashboard(): TextileDashboardData {
  return recomputeDashboardMetrics(
    createInitialOrders(),
    createInitialWorkforce(),
    createInitialMessages(),
    {
      active: true,
      orderCode: "ORD-304",
      lineName: "3-patok",
      sewingQty: 420,
      otkQty: 340,
      diffQty: 80,
      moneyAtRiskUsd: 1400,
      headline: {
        uz: "80 dona Pripiska / Yashirin Brak aniqlandi (3-patok · ORD-304)",
        ru: "Выявлено 80 шт. расхождения: Приписка / Скрытый брак (ORD-304)",
        en: "80 pcs Over-Reporting / Hidden Defect Detected (ORD-304)",
      },
      detail: {
        uz: "Tikish (420) va OTK (340) orasida nomuvofiqlik bor. 2 overlokchi kelmagani sabab $1,400 eksport jarimasi xavfi yonmoqda.",
        ru: "Пошив (420) и ОТК (340) не сходятся. Из-за нехватки 2 оверлоков под риском $1,400 штрафа.",
        en: "Sewing (420) vs QC (340) gap with 2 absent overlockers puts $1,400 export margin at risk.",
      },
    }
  );
}

export function applySimulationToDashboard(
  baseline: TextileDashboardData,
  params: SimulationParams
): { dashboard: TextileDashboardData; outcome: SimulationOutcome } {
  const baseOrder =
    baseline.orders.find((o) => o.id === params.orderId) ?? baseline.orders[0];

  const isModified =
    params.absentWorkers !== 0 ||
    params.volumeDeltaPct !== 0 ||
    params.extraOverlock !== 0 ||
    params.overtimeHours !== 0 ||
    params.subcontractQty !== 0;

  if (!isModified) {
    return {
      dashboard: baseline,
      outcome: buildOutcome(baseOrder, baseOrder, 0, baseline.avgWorkforceLoadPct, params, false),
    };
  }

  const stressDays =
    params.absentWorkers * 0.95 + (params.volumeDeltaPct / 15) * 1.1;
  const mitigationDays =
    params.extraOverlock * 1.1 +
    params.overtimeHours * 0.65 +
    params.subcontractQty / 135;

  const netDelayRaw = Math.round(
    baseOrder.forecastDelayDays + stressDays - mitigationDays
  );
  const simulatedDelayDays = Math.max(0, netDelayRaw);

  const actionCostUsd = Math.round(
    params.extraOverlock * 75 +
      params.overtimeHours * 35 +
      params.subcontractQty * 0.85
  );

  const volumeScale = 1 + params.volumeDeltaPct / 100;
  const baseRiskPerDay =
    baseOrder.forecastDelayDays > 0
      ? baseOrder.moneyAtRiskUsd / baseOrder.forecastDelayDays
      : 310;

  const simulatedRiskUsd =
    simulatedDelayDays === 0
      ? 0
      : Math.round(simulatedDelayDays * baseRiskPerDay * volumeScale);

  const simulatedStatus: TrafficLight =
    simulatedDelayDays >= 3 || simulatedRiskUsd >= 900
      ? "RED"
      : simulatedDelayDays >= 1 || simulatedRiskUsd > 0
        ? "YELLOW"
        : "GREEN";

  const extraPayrollPressure =
    params.absentWorkers * 2.4 +
    (params.volumeDeltaPct / 10) * 1.8 -
    params.subcontractQty / 180;
  const simulatedPayrollShortfall = Math.max(
    0,
    Number(
      (
        baseOrder.payrollShortfallMlnUzs +
        (simulatedDelayDays === 0 ? -baseOrder.payrollShortfallMlnUzs : extraPayrollPressure)
      ).toFixed(1)
    )
  );

  const updatedOrders = baseline.orders.map((order): TextileOrder => {
    if (order.id !== baseOrder.id) {
      return order;
    }
    return {
      ...order,
      targetQty: Math.round(order.targetQty * volumeScale),
      forecastDelayDays: simulatedDelayDays,
      moneyAtRiskUsd: simulatedRiskUsd,
      payrollShortfallMlnUzs: simulatedPayrollShortfall,
      status: simulatedStatus,
    };
  });

  const updatedWorkforce = baseline.workforce.map((role): WorkforceRoleMetric => {
    if (role.id === "overlock") {
      const nextAssigned = Math.max(
        6,
        role.assigned - params.absentWorkers + params.extraOverlock
      );
      const loadDelta =
        params.absentWorkers * 8 +
        Math.round(params.volumeDeltaPct * 0.6) -
        params.extraOverlock * 6 -
        params.overtimeHours * 3 -
        Math.round(params.subcontractQty / 45);
      const nextLoad = Math.max(65, Math.min(148, role.loadPct + loadDelta));
      const nextStatus: TrafficLight =
        nextLoad >= 110 ? "RED" : nextLoad >= 95 ? "YELLOW" : "GREEN";
      return {
        ...role,
        assigned: nextAssigned,
        loadPct: nextLoad,
        status: nextStatus,
      };
    }

    const secondaryDelta =
      Math.round(params.volumeDeltaPct * 0.45) +
      params.absentWorkers * 3 -
      params.overtimeHours * 2 -
      Math.round(params.subcontractQty / 60);
    const nextLoad = Math.max(65, Math.min(138, role.loadPct + secondaryDelta));
    const nextStatus: TrafficLight =
      nextLoad >= 110 ? "RED" : nextLoad >= 95 ? "YELLOW" : "GREEN";
    return {
      ...role,
      loadPct: nextLoad,
      status: nextStatus,
    };
  });

  const nextDashboard = recomputeDashboardMetrics(
    updatedOrders,
    updatedWorkforce,
    baseline.messages,
    baseline.pripiskaAlert
  );

  const simulatedOrder =
    updatedOrders.find((o) => o.id === baseOrder.id) ?? baseOrder;

  return {
    dashboard: nextDashboard,
    outcome: buildOutcome(
      baseOrder,
      simulatedOrder,
      actionCostUsd,
      nextDashboard.avgWorkforceLoadPct,
      params,
      true
    ),
  };
}

function buildOutcome(
  baseOrder: TextileOrder,
  simOrder: TextileOrder,
  actionCostUsd: number,
  avgWorkforceLoadPct: number,
  params: SimulationParams,
  isModified: boolean
): SimulationOutcome {
  const penaltySavedUsd = Math.max(0, baseOrder.moneyAtRiskUsd - simOrder.moneyAtRiskUsd);
  const netImpactUsd = penaltySavedUsd - actionCostUsd;

  if (!isModified) {
    return {
      orderId: baseOrder.id,
      orderCode: baseOrder.code,
      baselineDelayDays: baseOrder.forecastDelayDays,
      simulatedDelayDays: simOrder.forecastDelayDays,
      baselineStatus: baseOrder.status,
      simulatedStatus: simOrder.status,
      baselineRiskUsd: baseOrder.moneyAtRiskUsd,
      simulatedRiskUsd: simOrder.moneyAtRiskUsd,
      penaltySavedUsd: 0,
      actionCostUsd: 0,
      netImpactUsd: 0,
      avgWorkforceLoadPct,
      isModified: false,
      recommendation:
        baseOrder.status === "GREEN"
          ? {
              uz: `${baseOrder.code} hozirda barqaror. Yuqoridagi stress ssenariylardan birini yoqib ta'sirini tekshiring.`,
              ru: `${baseOrder.code} сейчас стабилен. Включите стресс-сценарий выше для проверки устойчивости.`,
              en: `${baseOrder.code} is currently on track. Toggle a stress scenario above to test impact.`,
            }
          : {
              uz: `${baseOrder.code} da ${baseOrder.forecastDelayDays} kun kechikish va $${baseOrder.moneyAtRiskUsd} jarima xavfi bor.`,
              ru: `По ${baseOrder.code} прогноз задержки ${baseOrder.forecastDelayDays} дн. и риск штрафа $${baseOrder.moneyAtRiskUsd}.`,
              en: `${baseOrder.code} has a ${baseOrder.forecastDelayDays}d delay forecast and $${baseOrder.moneyAtRiskUsd} penalty risk.`,
            },
      transferPlan: {
        uz: "6-patok va 7-patokda zaxira quvvat mavjud (16%), Pop Eksport Tikuv da esa 28% bo'sh liniya bor.",
        ru: "На 6-м и 7-м потоках есть резерв 16%, а в цехе Пап Экспорт свободно 28% мощности.",
        en: "Lines 6 & 7 hold 16% spare operator capacity; Pop Export plant has 28% open line capacity.",
      },
    };
  }

  if (simOrder.status === "GREEN") {
    const savedTotal = Math.max(penaltySavedUsd, baseOrder.moneyAtRiskUsd);
    return {
      orderId: baseOrder.id,
      orderCode: baseOrder.code,
      baselineDelayDays: baseOrder.forecastDelayDays,
      simulatedDelayDays: 0,
      baselineStatus: baseOrder.status,
      simulatedStatus: "GREEN",
      baselineRiskUsd: baseOrder.moneyAtRiskUsd,
      simulatedRiskUsd: 0,
      penaltySavedUsd: savedTotal,
      actionCostUsd,
      netImpactUsd: savedTotal - actionCostUsd,
      avgWorkforceLoadPct,
      isModified: true,
      recommendation: {
        uz: `Muammo hal qilindi: ${baseOrder.code} muddatida topshiriladi va $${savedTotal} jarimadan to'liq qutulib qolasiz (sof foyda: $${Math.max(0, savedTotal - actionCostUsd)}).`,
        ru: `Проблема решена: ${baseOrder.code} будет отгружен в срок, штраф $${savedTotal} полностью предотвращён (чистая выгода: $${Math.max(0, savedTotal - actionCostUsd)}).`,
        en: `Issue resolved: ${baseOrder.code} recovers on-time delivery, saving $${savedTotal} in penalties ($${Math.max(0, savedTotal - actionCostUsd)} net margin).`,
      },
      transferPlan:
        params.subcontractQty > 0
          ? {
              uz: `${params.subcontractQty} donani Pop Eksport Tikuv (28% bo'sh) sexiga o'tkazish tasdiqlandi.`,
              ru: `Передача ${params.subcontractQty} шт. в цех Пап Экспорт (резерв 28%) подтверждена.`,
              en: `Confirmed transferring ${params.subcontractQty} pcs to Pop Export (28% spare capacity).`,
            }
          : {
              uz: `7-patokdan ${Math.max(1, params.extraOverlock)} nafar overlokchini ${baseOrder.lineName} ga o'tkazish + ${params.overtimeHours} soat smena.`,
              ru: `Перевод ${Math.max(1, params.extraOverlock)} оверлочниц с 7-потока на ${baseOrder.lineName} + ${params.overtimeHours}ч смена.`,
              en: `Transfer ${Math.max(1, params.extraOverlock)} overlockers from Line 7 to ${baseOrder.lineName} + ${params.overtimeHours}h shift.`,
            },
    };
  }

  const neededStaff = Math.max(1, Math.min(3, Math.ceil(simOrder.forecastDelayDays / 1.4)));
  const potentialSavings = simOrder.moneyAtRiskUsd;
  return {
    orderId: baseOrder.id,
    orderCode: baseOrder.code,
    baselineDelayDays: baseOrder.forecastDelayDays,
    simulatedDelayDays: simOrder.forecastDelayDays,
    baselineStatus: baseOrder.status,
    simulatedStatus: simOrder.status,
    baselineRiskUsd: baseOrder.moneyAtRiskUsd,
    simulatedRiskUsd: simOrder.moneyAtRiskUsd,
    penaltySavedUsd,
    actionCostUsd,
    netImpactUsd,
    avgWorkforceLoadPct,
    isModified: true,
    recommendation: {
      uz: `Diqqat: ${baseOrder.code} da ${simOrder.forecastDelayDays} kun kechikish va $${potentialSavings} jarima xavfi yuzaga keldi!`,
      ru: `Внимание: по ${baseOrder.code} возникает задержка ${simOrder.forecastDelayDays} дн. и риск штрафа $${potentialSavings}!`,
      en: `Alert: ${baseOrder.code} shifts to ${simOrder.forecastDelayDays}d delay with $${potentialSavings} penalty exposure!`,
    },
    transferPlan:
      params.volumeDeltaPct > 0
        ? {
            uz: `AI Tavsiya: Hajm oshishini qoplash uchun 250–300 donani Pop Eksport Tikuv ga bering va 6-patokdan ${neededStaff} kadr o'tkazing — $${potentialSavings} jarimadan qutulasiz.`,
            ru: `Совет AI: передайте 250–300 шт. в Пап Экспорт и переведите ${neededStaff} чел. с 6-потока — спасёте $${potentialSavings} штрафа.`,
            en: `AI Plan: Route 250–300 pcs to Pop Export and move ${neededStaff} staff from Line 6 to save $${potentialSavings} in penalties.`,
          }
        : {
            uz: `AI Tavsiya: 6-patok va 7-patokdan ${neededStaff} nafar overlokchini ${baseOrder.lineName} ga o'tkazing + 3 soat smena qo'shing — $${potentialSavings} jarimadan qutulib qolasiz.`,
            ru: `Совет AI: переведите ${neededStaff} оверлочниц с 6-го и 7-го потоков на ${baseOrder.lineName} + 3ч смена — спасёте $${potentialSavings} штрафа.`,
            en: `AI Plan: Transfer ${neededStaff} overlockers from Lines 6 & 7 to ${baseOrder.lineName} + 3h shift to save $${potentialSavings} penalty.`,
          },
  };
}

export function runLocalDeterministicIngest(
  current: TextileDashboardData,
  input: IngestInput
): TextileDashboardData {
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const lower = input.text.toLowerCase();

  let targetCode = "ORD-304";
  if (input.presetId === "furnitura" || lower.includes("xudi") || lower.includes("2-liniya")) {
    targetCode = "ORD-302";
  } else if (
    input.presetId === "notebook" ||
    Boolean(input.imageBase64) ||
    lower.includes("305") ||
    lower.includes("kostyum")
  ) {
    targetCode = "ORD-305";
  } else if (input.presetId === "healthy" || lower.includes("polo") || lower.includes("1-patok")) {
    targetCode = "ORD-301";
  }

  const numbers = Array.from(input.text.matchAll(/\b\d{2,4}\b/g)).map((m) => Number(m[0]));
  let sewingQty = numbers[0] ?? 420;
  let otkQty = numbers[1] ?? Math.max(0, sewingQty - 80);

  if (targetCode === "ORD-302" && !input.text.includes("OTK")) {
    sewingQty = 180;
    otkQty = 155;
  } else if (targetCode === "ORD-305" && numbers.length >= 4) {
    sewingQty = numbers[2] ?? 460;
    otkQty = numbers[3] ?? 410;
  } else if (targetCode === "ORD-301" && numbers.length >= 2) {
    sewingQty = numbers[0] ?? 310;
    otkQty = numbers[1] ?? 308;
  }
  if (otkQty > sewingQty) {
    otkQty = sewingQty;
  }

  const diffQty = Math.max(0, sewingQty - otkQty);
  const missingWorkers =
    lower.includes("2") && lower.includes("overlok")
      ? 2
      : lower.includes("yo'q") || lower.includes("нет") || lower.includes("absent")
        ? 1
        : 0;

  const imageDataUrl =
    input.imageDataUrl ??
    (input.presetId === "notebook" ? buildNotebookMockSvgDataUrl() : undefined);
  const imageName =
    input.imageName ?? (input.presetId === "notebook" ? "sex_daftari_4patok.png" : undefined);

  const userMsg: BrigadirMessage = {
    id: `msg-u-${Date.now()}`,
    sender: "brigadir",
    timestamp: ts,
    text: input.text,
    imageDataUrl,
    imageName,
  };

  const nextOrders = current.orders.map((order): TextileOrder => {
    if (order.code !== targetCode) {
      return order;
    }
    const nextStatus: TrafficLight =
      diffQty >= 40 || missingWorkers >= 2 || lower.includes("to'xtab")
        ? "RED"
        : diffQty >= 15 || missingWorkers >= 1
          ? "YELLOW"
          : "GREEN";
    const nextDelay = nextStatus === "RED" ? Math.max(3, order.forecastDelayDays) : nextStatus === "YELLOW" ? 2 : 0;
    const nextRisk = nextStatus === "RED" ? Math.max(920, diffQty * 18 || 1400) : nextStatus === "YELLOW" ? 540 : 0;
    return {
      ...order,
      stages: {
        ...order.stages,
        sewing: Math.max(order.stages.sewing, sewingQty),
        otk: Math.max(order.stages.otk, otkQty),
      },
      discrepancyQty: diffQty,
      forecastDelayDays: nextDelay,
      moneyAtRiskUsd: nextRisk,
      status: nextStatus,
    };
  });

  const targetOrder = nextOrders.find((o) => o.code === targetCode) ?? nextOrders[0];
  const rate = targetCode === "ORD-302" ? 8500 : targetCode === "ORD-305" ? 11000 : 4500;

  const botMsg: BrigadirMessage = {
    id: `msg-b-${Date.now() + 1}`,
    sender: "copilot",
    timestamp: ts,
    text:
      diffQty >= 20
        ? {
            uz: `${targetOrder.code} tekshirildi: ${diffQty} dona farq topildi. Boshqaruv paneli yangilandi.`,
            ru: `Заказ ${targetOrder.code} проверен: расхождение ${diffQty} шт. Панель обновлена.`,
            en: `${targetOrder.code} checked: ${diffQty} pcs gap flagged. Dashboard updated.`,
          }
        : {
            uz: `${targetOrder.code} smenasi balansda qabul qilindi.`,
            ru: `Смена по ${targetOrder.code} принята в балансе.`,
            en: `${targetOrder.code} shift accepted in balance.`,
          },
    parsedTags: {
      line: `${targetOrder.lineName} · ${targetOrder.code}`,
      sewingQty,
      otkQty,
      discrepancyQty: diffQty,
      missingWorkers,
    },
    pieceRate: {
      verifiedQty: otkQty,
      totalEarnedUzs: otkQty * rate,
      heldQty: diffQty,
    },
  };

  const nextAlert: PripiskaAlert =
    diffQty >= 20
      ? {
          active: true,
          orderCode: targetOrder.code,
          lineName: targetOrder.lineName,
          sewingQty,
          otkQty,
          diffQty,
          moneyAtRiskUsd: targetOrder.moneyAtRiskUsd,
          headline: {
            uz: `${diffQty} dona Pripiska / Yashirin Brak aniqlandi (${targetOrder.lineName} · ${targetOrder.code})`,
            ru: `Выявлено ${diffQty} шт. расхождения: Приписка / Брак (${targetOrder.lineName} · ${targetOrder.code})`,
            en: `${diffQty} pcs Gap / Hidden Defect Detected (${targetOrder.lineName} · ${targetOrder.code})`,
          },
          detail: {
            uz: `Tikish (${sewingQty}) va OTK (${otkQty}) orasida farq aniqlandi. Xavf ostidagi summa: $${targetOrder.moneyAtRiskUsd}.`,
            ru: `Расхождение между пошивом (${sewingQty}) и ОТК (${otkQty}). Под риском: $${targetOrder.moneyAtRiskUsd}.`,
            en: `Mismatch between Sewing (${sewingQty}) and QC (${otkQty}). Exposure: $${targetOrder.moneyAtRiskUsd}.`,
          },
        }
      : {
          active: false,
          orderCode: targetOrder.code,
          lineName: targetOrder.lineName,
          sewingQty,
          otkQty,
          diffQty: 0,
          moneyAtRiskUsd: 0,
          headline: { uz: "Balans me'yorda", ru: "Баланс в норме", en: "Balanced" },
          detail: { uz: "Og'ish yo'q.", ru: "Отклонений нет.", en: "No drift." },
        };

  return recomputeDashboardMetrics(
    nextOrders,
    current.workforce,
    [...current.messages, userMsg, botMsg],
    nextAlert
  );
}
