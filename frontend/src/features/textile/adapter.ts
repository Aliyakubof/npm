import { buildNotebookMockSvgDataUrl } from "./data/presets";
import type {
  BrigadirMessage,
  BrigadirPreset,
  PripiskaAlert,
  RiskCashDayPoint,
  SubcontractorUnit,
  TextileDashboardData,
  TextileOrder,
  TrafficLight,
  WorkforceRoleMetric,
} from "./types";

interface BackendOrderSummary {
  order_id: string;
  client_name: string;
  product_name: string;
  business_model: "FOB" | "CMT";
  line_id: string;
  total_qty: number;
  cut_qty: number;
  sewn_qty: number;
  qc_passed_qty: number;
  packed_qty: number;
  smv_minutes: number;
  projected_delay_days: number;
  status: TrafficLight;
  blocker_reason: string;
  balance_discrepancy_qty: number;
  money_at_risk_usd: number;
  payment_due_days: number;
}

interface BackendBalanceAlert {
  order_id: string;
  line_id: string;
  discrepancy_qty: number;
  financial_impact_usd: number;
  message_uz: string;
}

interface BackendSkillLoadItem {
  skill_code: string;
  skill_label_uz: string;
  required_count: number;
  present_count: number;
  utilization_pct: number;
  status: TrafficLight;
}

interface BackendCashflowWeekBucket {
  week_label: string;
  cash_gap_usd: number;
  cash_gap_uzs_mln: number;
  is_cash_gap: boolean;
}

interface BackendSubcontractorPartner {
  partner_id: string;
  name: string;
  district: string;
  specialty: string;
  free_daily_capacity_qty: number;
  quality_score_aql: string;
  verified_by_cluster: boolean;
}

interface BackendDemoPreset {
  preset_id: string;
  badge: string;
  title_uz: string;
  channel: string;
  message_text: string;
}

interface BackendStoredReportItem {
  id: number;
  channel: string;
  raw_text: string;
  order_id: string;
  line_id: string;
  created_at: string;
  parsed: {
    sewn_delta_qty: number;
    qc_passed_delta_qty: number;
    absent_overlock: number;
    absent_raspashivka: number;
    brigadir_piece_rate_earned_uzs: number;
    summary_uz: string;
  };
}

export interface BackendDashboardResponse {
  factory_name: string;
  currency_rate_uzs: number;
  kpi: {
    red_count: number;
    yellow_count: number;
    green_count: number;
    total_money_at_risk_usd: number;
    peak_cash_gap_uzs_mln: number;
    overall_efficiency_pct: number;
  };
  orders: BackendOrderSummary[];
  balance_alerts: BackendBalanceAlert[];
  skills: BackendSkillLoadItem[];
  cashflow_30d: BackendCashflowWeekBucket[];
  recent_reports: BackendStoredReportItem[];
  subcontractors: BackendSubcontractorPartner[];
  presets: BackendDemoPreset[];
  runtime: {
    live_api_configured: boolean;
  };
}

export interface BackendIngestResponse {
  dashboard: BackendDashboardResponse;
}

function adaptOrders(raw: BackendDashboardResponse): TextileOrder[] {
  return raw.orders.map((o) => {
    const payrollShortfallMlnUzs = Number(
      ((o.money_at_risk_usd * 0.65 * raw.currency_rate_uzs) / 1_000_000).toFixed(1)
    );
    return {
      id: o.order_id,
      code: o.order_id,
      modelName: o.product_name,
      clientName: o.client_name,
      orderType: o.business_model,
      lineName: o.line_id,
      targetQty: o.total_qty,
      smvMinutes: o.smv_minutes,
      stages: {
        cutting: o.cut_qty,
        sewing: o.sewn_qty,
        otk: o.qc_passed_qty,
        packing: o.packed_qty,
      },
      discrepancyQty: o.balance_discrepancy_qty,
      forecastDelayDays: o.projected_delay_days,
      moneyAtRiskUsd: Math.round(o.money_at_risk_usd),
      payrollShortfallMlnUzs,
      status: o.status,
      bottleneckNote: o.blocker_reason || "Me'yorda ketmoqda",
      deadlineLabel: `${o.payment_due_days} kun`,
    };
  });
}

function adaptTimeline(raw: BackendDashboardResponse): RiskCashDayPoint[] {
  const buckets = raw.cashflow_30d;
  if (!buckets.length) {
    return [];
  }
  const points: RiskCashDayPoint[] = [];
  for (let i = 0; i < 12; i += 1) {
    const b = buckets[i % buckets.length];
    const dayNum = i * 2 + 3;
    const isPayroll = i === 5 || i === 11 || b.is_cash_gap;
    points.push({
      dayLabel: String(Math.min(30, dayNum)),
      riskUsd: Math.max(120, Math.round(raw.kpi.total_money_at_risk_usd * (0.2 + (i % 4) * 0.14))),
      cashGapMlnUzs: b.cash_gap_uzs_mln > 0 ? Number(b.cash_gap_uzs_mln.toFixed(1)) : Number((4.2 + (i % 3) * 1.8).toFixed(1)),
      isPayrollDay: isPayroll,
    });
  }
  return points;
}

function adaptMessages(raw: BackendDashboardResponse): BrigadirMessage[] {
  const ordered = [...raw.recent_reports].reverse();
  const list: BrigadirMessage[] = [];
  for (const rep of ordered) {
    const hhmm = rep.created_at.slice(11, 16) || "16:40";
    const diff = Math.max(0, rep.parsed.sewn_delta_qty - rep.parsed.qc_passed_delta_qty);
    list.push({
      id: `rep-u-${rep.id}`,
      sender: "brigadir",
      timestamp: hhmm,
      text: rep.raw_text,
      imageDataUrl: rep.channel === "ledger_photo" ? buildNotebookMockSvgDataUrl() : undefined,
      imageName: rep.channel === "ledger_photo" ? "kunlik_daftar.png" : undefined,
    });
    list.push({
      id: `rep-b-${rep.id}`,
      sender: "copilot",
      timestamp: hhmm,
      text: rep.parsed.summary_uz,
      parsedTags: {
        line: `${rep.line_id} · ${rep.order_id}`,
        sewingQty: rep.parsed.sewn_delta_qty,
        otkQty: rep.parsed.qc_passed_delta_qty,
        discrepancyQty: diff,
        missingWorkers: rep.parsed.absent_overlock + rep.parsed.absent_raspashivka,
      },
      pieceRate: {
        verifiedQty: rep.parsed.qc_passed_delta_qty,
        totalEarnedUzs: Math.round(rep.parsed.brigadir_piece_rate_earned_uzs),
        heldQty: diff,
      },
    });
  }
  return list;
}

function adaptPresets(raw: BackendDashboardResponse): BrigadirPreset[] {
  return raw.presets.map((p) => {
    const upper = p.badge.toUpperCase();
    const badgeType: TrafficLight = upper.includes("XAVFLI")
      ? "RED"
      : upper.includes("DIQQAT")
        ? "YELLOW"
        : "GREEN";
    const orderMatch = p.message_text.match(/NMN-\d+/);
    return {
      id: p.preset_id,
      badgeType,
      shortTag: p.badge,
      label: p.title_uz,
      message: p.message_text,
      orderCode: orderMatch ? orderMatch[0] : "NMN-2401",
      isNotebookImage: p.channel === "ledger_photo",
    };
  });
}

export function adaptBackendDashboard(raw: BackendDashboardResponse): TextileDashboardData {
  const orders = adaptOrders(raw);
  const workforce: WorkforceRoleMetric[] = raw.skills.map((s) => ({
    id: s.skill_code,
    role: s.skill_label_uz,
    assigned: s.present_count,
    required: s.required_count,
    loadPct: Math.round(s.utilization_pct),
    status: s.status,
  }));

  const subcontractors: SubcontractorUnit[] = raw.subcontractors.map((sub) => {
    const loadPct = Math.max(68, Math.min(94, 100 - Math.round(sub.free_daily_capacity_qty / 20)));
    const qMatch = sub.quality_score_aql.match(/[\d.]+/);
    const qualityPct = qMatch ? Number(qMatch[0]) : 98.2;
    return {
      id: sub.partner_id,
      name: sub.name,
      city: sub.district,
      activeOrderCode: sub.specialty,
      capacityPct: loadPct,
      delayDays: 0,
      qualityPct,
      status: "GREEN",
      isolatedNote: `${sub.free_daily_capacity_qty} dona/kun bo'sh quvvat`,
    };
  });

  const topAlert = raw.balance_alerts[0];
  const alertOrder = topAlert
    ? orders.find((o) => o.code === topAlert.order_id)
    : undefined;

  const pripiskaAlert: PripiskaAlert = topAlert
    ? {
        active: true,
        orderCode: topAlert.order_id,
        lineName: topAlert.line_id,
        sewingQty: alertOrder?.stages.sewing ?? 420,
        otkQty: alertOrder?.stages.otk ?? 340,
        diffQty: topAlert.discrepancy_qty,
        moneyAtRiskUsd: Math.round(topAlert.financial_impact_usd),
        headline: `${topAlert.discrepancy_qty} dona hisob farqi / pripiska (${topAlert.line_id} · ${topAlert.order_id})`,
        detail: topAlert.message_uz,
      }
    : {
        active: false,
        orderCode: "",
        lineName: "",
        sewingQty: 0,
        otkQty: 0,
        diffQty: 0,
        moneyAtRiskUsd: 0,
        headline: "Balans barqaror",
        detail: "Bo'g'inlararo tafovut topilmadi.",
      };

  const avgWorkforceLoadPct = Math.round(
    workforce.reduce((sum, w) => sum + w.loadPct, 0) / Math.max(1, workforce.length)
  );

  return {
    factoryName: raw.factory_name,
    totalMoneyAtRiskUsd: Math.round(raw.kpi.total_money_at_risk_usd),
    payrollShortfallMlnUzs: Number(raw.kpi.peak_cash_gap_uzs_mln.toFixed(1)),
    nextPayrollDays: 4,
    avgWorkforceLoadPct,
    redOrdersCount: raw.kpi.red_count,
    yellowOrdersCount: raw.kpi.yellow_count,
    greenOrdersCount: raw.kpi.green_count,
    missingOperatorsCount: workforce.reduce(
      (sum, w) => sum + Math.max(0, w.required - w.assigned),
      0
    ),
    idleLinesCount: 1,
    pripiskaAlert,
    orders,
    riskTimeline: adaptTimeline(raw),
    workforce,
    subcontractors,
    messages: adaptMessages(raw),
    presets: adaptPresets(raw),
    dataSourceMode: raw.runtime.live_api_configured ? "live-api" : "deterministic-fallback",
  };
}
