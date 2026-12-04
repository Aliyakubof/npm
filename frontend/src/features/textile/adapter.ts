import type {
  ActionScenario,
  BalanceAlertItem,
  CashflowWeek,
  DashboardData,
  DemoPreset,
  ParsedReport,
  PulseActionResult,
  PulseActionType,
  PulseData,
  PulseMoodComment,
  PulseMoodSummary,
  PulseMoodType,
  SimulationResult,
  SkillLoadItem,
  StoredReportItem,
  SubcontractorPartner,
  TelegramStatus,
  TelegramSyncResult,
  TextileOrder,
} from "./types";

export interface RawDashboardResponse {
  factory_name: string;
  currency_rate_uzs: number;
  kpi: {
    total_orders: number;
    red_count: number;
    yellow_count: number;
    green_count: number;
    total_money_at_risk_usd: number;
    total_pripiska_units: number;
    peak_cash_gap_uzs_mln: number;
    peak_cash_gap_week: string;
    overall_efficiency_pct: number;
  };
  orders: Array<{
    order_id: string;
    client_name: string;
    product_name: string;
    business_model: "FOB" | "CMT";
    line_id: string;
    total_qty: number;
    cut_qty: number;
    sewn_qty: number;
    qc_passed_qty: number;
    defect_qty: number;
    packed_qty: number;
    remaining_qty: number;
    smv_minutes: number;
    assigned_workers: number;
    present_workers: number;
    absent_overlock: number;
    absent_raspashivka: number;
    daily_capacity_qty: number;
    deadline_days: number;
    projected_days_to_finish: number;
    projected_delay_days: number;
    status: "RED" | "YELLOW" | "GREEN";
    bottleneck_stage: string;
    blocker_reason: string;
    balance_discrepancy_qty: number;
    order_value_usd: number;
    penalty_risk_usd: number;
    defect_loss_usd: number;
    money_at_risk_usd: number;
    payment_due_days: number;
    piece_rate_uzs: number;
  }>;
  balance_alerts: Array<{
    order_id: string;
    order_name: string;
    line_id: string;
    anomaly_type: string;
    severity: "CRITICAL" | "WARNING";
    discrepancy_qty: number;
    financial_impact_usd: number;
    message_uz: string;
  }>;
  skills: Array<{
    skill_code: string;
    skill_label_uz: string;
    required_count: number;
    present_count: number;
    deficit_count: number;
    utilization_pct: number;
    status: "RED" | "YELLOW" | "GREEN";
  }>;
  cashflow_30d: Array<{
    week_label: string;
    planned_inflow_usd: number;
    projected_inflow_usd: number;
    outflow_payroll_and_ops_usd: number;
    net_balance_usd: number;
    cash_gap_usd: number;
    cash_gap_uzs_mln: number;
    payroll_event_uzs_mln: number;
    is_cash_gap: boolean;
  }>;
  recent_reports: Array<{
    id: number;
    sender_name: string;
    channel: "telegram_voice" | "telegram_text" | "ledger_photo";
    raw_text: string;
    has_image: boolean;
    order_id: string;
    line_id: string;
    parsed: {
      order_id: string;
      line_id: string;
      cut_delta_qty?: number;
      sewn_delta_qty: number;
      qc_passed_delta_qty: number;
      defect_delta_qty: number;
      packed_delta_qty?: number;
      absent_overlock: number;
      absent_raspashivka: number;
      blocker_reason: string;
      confidence?: number;
      detected_jargon_terms?: string[];
      brigadir_piece_rate_earned_uzs: number;
      transcript_uz?: string;
      summary_uz: string;
    };
    source_mode: "live-api" | "local-cache" | "deterministic-fallback";
    latency_ms: number;
    created_at: string;
  }>;
  subcontractors: Array<{
    partner_id: string;
    name: string;
    district: string;
    specialty: string;
    free_daily_capacity_qty: number;
    quality_score_aql: string;
    cost_per_unit_usd: number;
    verified_by_cluster: boolean;
  }>;
  ai_top_scenarios: Array<{
    scenario_id: "OVERTIME" | "REALLOCATE" | "SUBCONTRACT";
    title_uz: string;
    description_uz: string;
    extra_cost_usd: number;
    penalty_saved_usd: number;
    net_benefit_usd: number;
    days_recovered: number;
    recommended_params: {
      order_id: string;
      extra_overlock: number;
      extra_raspashivka: number;
      overtime_hours: number;
      subcontract_qty: number;
      resolve_blocker: boolean;
    };
  }>;
  presets: Array<{
    preset_id: string;
    badge: string;
    title_uz: string;
    channel: "telegram_voice" | "telegram_text" | "ledger_photo";
    sender_name: string;
    message_text: string;
    expected_highlight_uz: string;
  }>;
  runtime: {
    gemini_model: string;
    live_api_configured: boolean;
    demo_fallback_enabled: boolean;
    db_mode: string;
  };
}

export interface RawSimulationResponse {
  order_id: string;
  order_name: string;
  before_status: "RED" | "YELLOW" | "GREEN";
  after_status: "RED" | "YELLOW" | "GREEN";
  before_delay_days: number;
  after_delay_days: number;
  days_saved: number;
  before_money_at_risk_usd: number;
  after_money_at_risk_usd: number;
  intervention_cost_usd: number;
  penalty_saved_usd: number;
  net_benefit_usd: number;
  cash_gap_reduced_uzs_mln: number;
  ai_decision_summary_uz: string;
  source_mode: "live-api" | "local-cache" | "deterministic-fallback";
  latency_ms: number;
  scenarios: RawDashboardResponse["ai_top_scenarios"];
  projected_cashflow: RawDashboardResponse["cashflow_30d"];
}

export interface RawIngestResponse {
  report_id: number;
  parsed: RawDashboardResponse["recent_reports"][number]["parsed"];
  source_mode: "live-api" | "local-cache" | "deterministic-fallback";
  latency_ms: number;
  new_alerts: RawDashboardResponse["balance_alerts"];
  dashboard: RawDashboardResponse;
}

export interface RawApplyResponse {
  applied: boolean;
  simulation: RawSimulationResponse;
  dashboard: RawDashboardResponse;
}

export interface RawTelegramStatus {
  configured: boolean;
  mode: "live-bot-ready" | "simulator-only";
  bot_username: string | null;
  bot_link: string | null;
  polling_active: boolean;
  manager_chat_count?: number;
  hint_uz: string;
}

function mapScenarios(raw: RawDashboardResponse["ai_top_scenarios"]): ActionScenario[] {
  return raw.map((s) => ({
    scenarioId: s.scenario_id,
    titleUz: s.title_uz,
    descriptionUz: s.description_uz,
    extraCostUsd: s.extra_cost_usd,
    penaltySavedUsd: s.penalty_saved_usd,
    netBenefitUsd: s.net_benefit_usd,
    daysRecovered: s.days_recovered,
    recommendedParams: s.recommended_params,
  }));
}

function mapCashflow(raw: RawDashboardResponse["cashflow_30d"]): CashflowWeek[] {
  return raw.map((c) => ({
    weekLabel: c.week_label,
    plannedInflowUsd: c.planned_inflow_usd,
    projectedInflowUsd: c.projected_inflow_usd,
    outflowUsd: c.outflow_payroll_and_ops_usd,
    netBalanceUsd: c.net_balance_usd,
    cashGapUsd: c.cash_gap_usd,
    cashGapUzsMln: c.cash_gap_uzs_mln,
    payrollEventUzsMln: c.payroll_event_uzs_mln,
    isCashGap: c.is_cash_gap,
  }));
}

export interface RawTelegramSyncResponse {
  processed_count: number;
  reports_ingested: number[];
  reply_sent_count: number;
  status_note_uz: string;
}

export function adaptParsedReport(
  raw: RawDashboardResponse["recent_reports"][number]["parsed"]
): ParsedReport {
  return {
    orderId: raw.order_id,
    lineId: raw.line_id,
    cutDeltaQty: raw.cut_delta_qty ?? 0,
    sewnDeltaQty: raw.sewn_delta_qty,
    qcPassedDeltaQty: raw.qc_passed_delta_qty,
    defectDeltaQty: raw.defect_delta_qty,
    packedDeltaQty: raw.packed_delta_qty ?? 0,
    absentOverlock: raw.absent_overlock,
    absentRaspashivka: raw.absent_raspashivka,
    blockerReason: raw.blocker_reason,
    confidence: raw.confidence ?? 0.92,
    detectedJargonTerms: raw.detected_jargon_terms ?? [],
    brigadirPieceRateEarnedUzs: raw.brigadir_piece_rate_earned_uzs,
    transcriptUz: raw.transcript_uz ?? "",
    summaryUz: raw.summary_uz,
  };
}

export function adaptDashboard(raw: RawDashboardResponse): DashboardData {
  const orders: TextileOrder[] = raw.orders.map((o) => ({
    id: o.order_id,
    clientName: o.client_name,
    productName: o.product_name,
    businessModel: o.business_model,
    lineId: o.line_id,
    totalQty: o.total_qty,
    cutQty: o.cut_qty,
    sewnQty: o.sewn_qty,
    qcPassedQty: o.qc_passed_qty,
    defectQty: o.defect_qty,
    packedQty: o.packed_qty,
    remainingQty: o.remaining_qty,
    smvMinutes: o.smv_minutes,
    assignedWorkers: o.assigned_workers,
    presentWorkers: o.present_workers,
    absentOverlock: o.absent_overlock,
    absentRaspashivka: o.absent_raspashivka,
    dailyCapacityQty: o.daily_capacity_qty,
    deadlineDays: o.deadline_days,
    projectedDaysToFinish: o.projected_days_to_finish,
    projectedDelayDays: o.projected_delay_days,
    status: o.status,
    bottleneckStage: o.bottleneck_stage,
    blockerReason: o.blocker_reason,
    balanceDiscrepancyQty: o.balance_discrepancy_qty,
    orderValueUsd: o.order_value_usd,
    penaltyRiskUsd: o.penalty_risk_usd,
    defectLossUsd: o.defect_loss_usd,
    moneyAtRiskUsd: o.money_at_risk_usd,
    paymentDueDays: o.payment_due_days,
    pieceRateUzs: o.piece_rate_uzs,
  }));

  const balanceAlerts: BalanceAlertItem[] = raw.balance_alerts.map((a) => ({
    orderId: a.order_id,
    orderName: a.order_name,
    lineId: a.line_id,
    anomalyType: a.anomaly_type,
    severity: a.severity,
    discrepancyQty: a.discrepancy_qty,
    financialImpactUsd: a.financial_impact_usd,
    messageUz: a.message_uz,
  }));

  const skills: SkillLoadItem[] = raw.skills.map((s) => ({
    skillCode: s.skill_code,
    skillLabelUz: s.skill_label_uz,
    requiredCount: s.required_count,
    presentCount: s.present_count,
    deficitCount: s.deficit_count,
    utilizationPct: s.utilization_pct,
    status: s.status,
  }));

  const recentReports: StoredReportItem[] = raw.recent_reports.map((r) => ({
    id: r.id,
    senderName: r.sender_name,
    channel: r.channel,
    rawText: r.raw_text,
    hasImage: r.has_image,
    orderId: r.order_id,
    lineId: r.line_id,
    parsed: adaptParsedReport(r.parsed),
    sourceMode: r.source_mode,
    latencyMs: r.latency_ms,
    createdAt: r.created_at,
  }));

  const subcontractors: SubcontractorPartner[] = raw.subcontractors.map((p) => ({
    partnerId: p.partner_id,
    name: p.name,
    district: p.district,
    specialty: p.specialty,
    freeDailyCapacityQty: p.free_daily_capacity_qty,
    qualityScore: p.quality_score_aql,
    costPerUnitUsd: p.cost_per_unit_usd,
    verifiedByCluster: p.verified_by_cluster,
  }));

  const presets: DemoPreset[] = raw.presets.map((pr) => ({
    presetId: pr.preset_id,
    badge: pr.badge,
    titleUz: pr.title_uz,
    channel: pr.channel,
    senderName: pr.sender_name,
    messageText: pr.message_text,
    expectedHighlightUz: pr.expected_highlight_uz,
  }));

  return {
    factoryName: raw.factory_name,
    currencyRateUzs: raw.currency_rate_uzs,
    kpi: {
      totalOrders: raw.kpi.total_orders,
      redCount: raw.kpi.red_count,
      yellowCount: raw.kpi.yellow_count,
      greenCount: raw.kpi.green_count,
      totalMoneyAtRiskUsd: raw.kpi.total_money_at_risk_usd,
      totalPripiskaUnits: raw.kpi.total_pripiska_units,
      peakCashGapUzsMln: raw.kpi.peak_cash_gap_uzs_mln,
      peakCashGapWeek: raw.kpi.peak_cash_gap_week,
      overallEfficiencyPct: raw.kpi.overall_efficiency_pct,
    },
    orders,
    balanceAlerts,
    skills,
    cashflow30d: mapCashflow(raw.cashflow_30d),
    recentReports,
    subcontractors,
    aiTopScenarios: mapScenarios(raw.ai_top_scenarios),
    presets,
    runtime: {
      geminiModel: raw.runtime.gemini_model,
      liveApiConfigured: raw.runtime.live_api_configured,
      demoFallbackEnabled: raw.runtime.demo_fallback_enabled,
      dbMode: raw.runtime.db_mode,
    },
  };
}

export function adaptSimulation(raw: RawSimulationResponse): SimulationResult {
  return {
    orderId: raw.order_id,
    orderName: raw.order_name,
    beforeStatus: raw.before_status,
    afterStatus: raw.after_status,
    beforeDelayDays: raw.before_delay_days,
    afterDelayDays: raw.after_delay_days,
    daysSaved: raw.days_saved,
    beforeMoneyAtRiskUsd: raw.before_money_at_risk_usd,
    afterMoneyAtRiskUsd: raw.after_money_at_risk_usd,
    interventionCostUsd: raw.intervention_cost_usd,
    penaltySavedUsd: raw.penalty_saved_usd,
    netBenefitUsd: raw.net_benefit_usd,
    cashGapReducedUzsMln: raw.cash_gap_reduced_uzs_mln,
    aiDecisionSummaryUz: raw.ai_decision_summary_uz,
    sourceMode: raw.source_mode,
    latencyMs: raw.latency_ms,
    scenarios: mapScenarios(raw.scenarios),
    projectedCashflow: mapCashflow(raw.projected_cashflow),
  };
}

export function adaptTelegramStatus(raw: RawTelegramStatus): TelegramStatus {
  return {
    configured: raw.configured,
    mode: raw.mode,
    botUsername: raw.bot_username,
    botLink: raw.bot_link,
    pollingActive: raw.polling_active,
    managerChatCount: raw.manager_chat_count ?? 0,
    hintUz: raw.hint_uz,
  };
}

export function adaptTelegramSync(raw: RawTelegramSyncResponse): TelegramSyncResult {
  return {
    processedCount: raw.processed_count,
    reportsIngested: raw.reports_ingested,
    replySentCount: raw.reply_sent_count,
    statusNoteUz: raw.status_note_uz,
  };
}

interface RawPulseMoodComment {
  id: number;
  line_id: string;
  mood: PulseMoodType;
  comment_uz: string;
  created_at: string;
}

interface RawPulseMoodSummary {
  good: number;
  hard: number;
  tired: number;
  total_votes: number;
  stability_pct: number;
  comments: RawPulseMoodComment[];
}

export interface RawPulseResponse {
  kpi: {
    high_risk_lines: number;
    total_lines: number;
    savable_turnover_loss_usd: number;
    team_mood_pct: number;
  };
  lines: Array<{
    line_id: string;
    order_id: string;
    product_name: string;
    skill_focus_uz: string;
    present_workers: number;
    assigned_workers: number;
    missing_workers: number;
    overtime_hours_week: number;
    piecework_drop_pct: number;
    risk_score: number;
    status: "RED" | "YELLOW" | "GREEN";
    retention_cost_usd: number;
    turnover_loss_usd: number;
    last_action_type: string;
    last_action_note_uz: string;
    mood_summary: RawPulseMoodSummary;
  }>;
  mood_summary: RawPulseMoodSummary;
  recent_comments: RawPulseMoodComment[];
}

export interface RawPulseActionResponse {
  applied: boolean;
  line_id: string;
  action_type: PulseActionType;
  note_uz: string;
  pulse: RawPulseResponse;
}

function mapPulseComment(raw: RawPulseMoodComment): PulseMoodComment {
  return {
    id: raw.id,
    lineId: raw.line_id,
    mood: raw.mood,
    commentUz: raw.comment_uz,
    createdAt: raw.created_at,
  };
}

function mapPulseMoodSummary(raw: RawPulseMoodSummary): PulseMoodSummary {
  return {
    good: raw.good,
    hard: raw.hard,
    tired: raw.tired,
    totalVotes: raw.total_votes,
    stabilityPct: raw.stability_pct,
    comments: raw.comments.map(mapPulseComment),
  };
}

export function adaptPulseResponse(raw: RawPulseResponse): PulseData {
  return {
    kpi: {
      highRiskLines: raw.kpi.high_risk_lines,
      totalLines: raw.kpi.total_lines,
      savableTurnoverLossUsd: raw.kpi.savable_turnover_loss_usd,
      teamMoodPct: raw.kpi.team_mood_pct,
    },
    lines: raw.lines.map((item) => ({
      lineId: item.line_id,
      orderId: item.order_id,
      productName: item.product_name,
      skillFocusUz: item.skill_focus_uz,
      presentWorkers: item.present_workers,
      assignedWorkers: item.assigned_workers,
      missingWorkers: item.missing_workers,
      overtimeHoursWeek: item.overtime_hours_week,
      pieceworkDropPct: item.piecework_drop_pct,
      riskScore: item.risk_score,
      status: item.status,
      retentionCostUsd: item.retention_cost_usd,
      turnoverLossUsd: item.turnover_loss_usd,
      lastActionType: item.last_action_type,
      lastActionNoteUz: item.last_action_note_uz,
      moodSummary: mapPulseMoodSummary(item.mood_summary),
    })),
    moodSummary: mapPulseMoodSummary(raw.mood_summary),
    recentComments: raw.recent_comments.map(mapPulseComment),
  };
}

export function adaptPulseActionResponse(raw: RawPulseActionResponse): PulseActionResult {
  return {
    applied: raw.applied,
    lineId: raw.line_id,
    actionType: raw.action_type,
    noteUz: raw.note_uz,
    pulse: adaptPulseResponse(raw.pulse),
  };
}
