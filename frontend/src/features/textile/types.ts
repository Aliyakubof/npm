export type LanguageCode = "uz" | "ru" | "en";
export type PageId = "overview" | "orders" | "brigadir";
export type TrafficLight = "RED" | "YELLOW" | "GREEN";
export type BusinessModel = "FOB" | "CMT";
export type InputChannel = "telegram_voice" | "telegram_text" | "ledger_photo";
export type SourceMode = "live-api" | "local-cache" | "deterministic-fallback";
export type ScenarioId = "OVERTIME" | "REALLOCATE" | "SUBCONTRACT";

export interface SimulationRequestPayload {
  order_id: string;
  extra_overlock: number;
  extra_raspashivka: number;
  overtime_hours: number;
  subcontract_qty: number;
  resolve_blocker: boolean;
}

export interface ActionScenario {
  scenarioId: ScenarioId;
  titleUz: string;
  descriptionUz: string;
  extraCostUsd: number;
  penaltySavedUsd: number;
  netBenefitUsd: number;
  daysRecovered: number;
  recommendedParams: SimulationRequestPayload;
}

export interface BalanceAlertItem {
  orderId: string;
  orderName: string;
  lineId: string;
  anomalyType: string;
  severity: "CRITICAL" | "WARNING";
  discrepancyQty: number;
  financialImpactUsd: number;
  messageUz: string;
}

export interface SkillLoadItem {
  skillCode: string;
  skillLabelUz: string;
  requiredCount: number;
  presentCount: number;
  deficitCount: number;
  utilizationPct: number;
  status: TrafficLight;
}

export interface CashflowWeek {
  weekLabel: string;
  plannedInflowUsd: number;
  projectedInflowUsd: number;
  outflowUsd: number;
  netBalanceUsd: number;
  cashGapUsd: number;
  cashGapUzsMln: number;
  payrollEventUzsMln: number;
  isCashGap: boolean;
}

export interface TextileOrder {
  id: string;
  clientName: string;
  productName: string;
  businessModel: BusinessModel;
  lineId: string;
  totalQty: number;
  cutQty: number;
  sewnQty: number;
  qcPassedQty: number;
  defectQty: number;
  packedQty: number;
  remainingQty: number;
  smvMinutes: number;
  assignedWorkers: number;
  presentWorkers: number;
  absentOverlock: number;
  absentRaspashivka: number;
  dailyCapacityQty: number;
  deadlineDays: number;
  projectedDaysToFinish: number;
  projectedDelayDays: number;
  status: TrafficLight;
  bottleneckStage: string;
  blockerReason: string;
  balanceDiscrepancyQty: number;
  orderValueUsd: number;
  penaltyRiskUsd: number;
  defectLossUsd: number;
  moneyAtRiskUsd: number;
  paymentDueDays: number;
  pieceRateUzs: number;
}

export interface SubcontractorPartner {
  partnerId: string;
  name: string;
  district: string;
  specialty: string;
  freeDailyCapacityQty: number;
  qualityScore: string;
  costPerUnitUsd: number;
  verifiedByCluster: boolean;
}

export interface DemoPreset {
  presetId: string;
  badge: string;
  titleUz: string;
  channel: InputChannel;
  senderName: string;
  messageText: string;
  expectedHighlightUz: string;
}

export interface ParsedReport {
  orderId: string;
  lineId: string;
  cutDeltaQty: number;
  sewnDeltaQty: number;
  qcPassedDeltaQty: number;
  defectDeltaQty: number;
  packedDeltaQty: number;
  absentOverlock: number;
  absentRaspashivka: number;
  blockerReason: string;
  confidence: number;
  detectedJargonTerms: string[];
  brigadirPieceRateEarnedUzs: number;
  transcriptUz: string;
  summaryUz: string;
}

export interface StoredReportItem {
  id: number;
  senderName: string;
  channel: InputChannel;
  rawText: string;
  hasImage: boolean;
  orderId: string;
  lineId: string;
  parsed: ParsedReport;
  sourceMode: SourceMode;
  latencyMs: number;
  createdAt: string;
}

export interface DashboardData {
  factoryName: string;
  currencyRateUzs: number;
  kpi: {
    totalOrders: number;
    redCount: number;
    yellowCount: number;
    greenCount: number;
    totalMoneyAtRiskUsd: number;
    totalPripiskaUnits: number;
    peakCashGapUzsMln: number;
    peakCashGapWeek: string;
    overallEfficiencyPct: number;
  };
  orders: TextileOrder[];
  balanceAlerts: BalanceAlertItem[];
  skills: SkillLoadItem[];
  cashflow30d: CashflowWeek[];
  recentReports: StoredReportItem[];
  subcontractors: SubcontractorPartner[];
  aiTopScenarios: ActionScenario[];
  presets: DemoPreset[];
  runtime: {
    geminiModel: string;
    liveApiConfigured: boolean;
    demoFallbackEnabled: boolean;
    dbMode: string;
  };
}

export interface SimulationResult {
  orderId: string;
  orderName: string;
  beforeStatus: TrafficLight;
  afterStatus: TrafficLight;
  beforeDelayDays: number;
  afterDelayDays: number;
  daysSaved: number;
  beforeMoneyAtRiskUsd: number;
  afterMoneyAtRiskUsd: number;
  interventionCostUsd: number;
  penaltySavedUsd: number;
  netBenefitUsd: number;
  cashGapReducedUzsMln: number;
  aiDecisionSummaryUz: string;
  sourceMode: SourceMode;
  latencyMs: number;
  scenarios: ActionScenario[];
  projectedCashflow: CashflowWeek[];
}

export interface TelegramStatus {
  configured: boolean;
  mode: "live-bot-ready" | "simulator-only";
  botUsername: string | null;
  botLink: string | null;
  pollingActive: boolean;
  managerChatCount: number;
  hintUz: string;
}

export interface TelegramSyncResult {
  processedCount: number;
  reportsIngested: number[];
  replySentCount: number;
  statusNoteUz: string;
}

export interface IngestInputPayload {
  senderName?: string;
  channel?: InputChannel;
  text: string;
  imageBase64?: string;
  audioBase64?: string;
}

export interface ToastNotice {
  id: number;
  tone: "success" | "warning" | "info";
  text: string;
}

export type DashboardViewState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: DashboardData }
  | { kind: "busy"; data: DashboardData };

export type PulseMoodType = "good" | "hard" | "tired";
export type PulseActionType = "bonus" | "day_off" | "fix_condition";

export interface PulseMoodComment {
  id: number;
  lineId: string;
  mood: PulseMoodType;
  commentUz: string;
  createdAt: string;
}

export interface PulseMoodSummary {
  good: number;
  hard: number;
  tired: number;
  totalVotes: number;
  stabilityPct: number;
  comments: PulseMoodComment[];
}

export interface PulseLineItem {
  lineId: string;
  orderId: string;
  productName: string;
  skillFocusUz: string;
  presentWorkers: number;
  assignedWorkers: number;
  missingWorkers: number;
  overtimeHoursWeek: number;
  pieceworkDropPct: number;
  riskScore: number;
  status: TrafficLight;
  retentionCostUsd: number;
  turnoverLossUsd: number;
  lastActionType: string;
  lastActionNoteUz: string;
  moodSummary: PulseMoodSummary;
}

export interface PulseData {
  kpi: {
    highRiskLines: number;
    totalLines: number;
    savableTurnoverLossUsd: number;
    teamMoodPct: number;
  };
  lines: PulseLineItem[];
  moodSummary: PulseMoodSummary;
  recentComments: PulseMoodComment[];
}

export interface PulseActionResult {
  applied: boolean;
  lineId: string;
  actionType: PulseActionType;
  noteUz: string;
  pulse: PulseData;
}
