export type LanguageCode = "uz" | "ru" | "en";

export type PageId = "overview" | "brigadir" | "orders" | "cluster";

export type TrafficLight = "RED" | "YELLOW" | "GREEN";

export type OrderModelType = "FOB" | "CMT";

export type LocalizedText = Record<LanguageCode, string>;

export type ResolvableText = string | LocalizedText;

export interface PipelineStages {
  cutting: number;
  sewing: number;
  otk: number;
  packing: number;
}

export interface TextileOrder {
  id: string;
  code: string;
  modelName: ResolvableText;
  clientName: string;
  orderType: OrderModelType;
  lineName: string;
  targetQty: number;
  smvMinutes: number;
  stages: PipelineStages;
  discrepancyQty: number;
  forecastDelayDays: number;
  moneyAtRiskUsd: number;
  payrollShortfallMlnUzs: number;
  status: TrafficLight;
  bottleneckNote: ResolvableText;
  deadlineLabel: ResolvableText;
}

export interface RiskCashDayPoint {
  dayLabel: string;
  riskUsd: number;
  cashGapMlnUzs: number;
  isPayrollDay: boolean;
}

export interface WorkforceRoleMetric {
  id: string;
  role: ResolvableText;
  assigned: number;
  required: number;
  loadPct: number;
  status: TrafficLight;
}

export interface SubcontractorUnit {
  id: string;
  name: string;
  city: string;
  activeOrderCode: string;
  capacityPct: number;
  delayDays: number;
  qualityPct: number;
  status: TrafficLight;
  isolatedNote: ResolvableText;
}

export interface PripiskaAlert {
  active: boolean;
  orderCode: string;
  lineName: string;
  sewingQty: number;
  otkQty: number;
  diffQty: number;
  moneyAtRiskUsd: number;
  headline: ResolvableText;
  detail: ResolvableText;
}

export interface ParsedBrigadirTags {
  line: string;
  sewingQty: number;
  otkQty: number;
  discrepancyQty: number;
  missingWorkers: number;
}

export interface PieceRateSummary {
  verifiedQty: number;
  totalEarnedUzs: number;
  heldQty: number;
}

export interface BrigadirMessage {
  id: string;
  sender: "brigadir" | "copilot";
  timestamp: string;
  text: ResolvableText;
  imageDataUrl?: string;
  imageName?: string;
  parsedTags?: ParsedBrigadirTags;
  pieceRate?: PieceRateSummary;
}

export interface BrigadirPreset {
  id: string;
  badgeType: TrafficLight;
  shortTag: ResolvableText;
  label: ResolvableText;
  message: string;
  orderCode: string;
  isNotebookImage?: boolean;
}

export interface SimulationParams {
  orderId: string;
  activeScenarioId: string | null;
  absentWorkers: number;
  volumeDeltaPct: number;
  extraOverlock: number;
  overtimeHours: number;
  subcontractQty: number;
}

export interface WhatIfPresetScenario {
  id: string;
  kind: "stress" | "rescue";
  title: ResolvableText;
  subtitle: ResolvableText;
  targetOrderId: string;
  params: Omit<SimulationParams, "orderId" | "activeScenarioId">;
}

export interface SimulationOutcome {
  orderId: string;
  orderCode: string;
  baselineDelayDays: number;
  simulatedDelayDays: number;
  baselineStatus: TrafficLight;
  simulatedStatus: TrafficLight;
  baselineRiskUsd: number;
  simulatedRiskUsd: number;
  penaltySavedUsd: number;
  actionCostUsd: number;
  netImpactUsd: number;
  avgWorkforceLoadPct: number;
  recommendation: ResolvableText;
  transferPlan: ResolvableText;
  isModified: boolean;
}

export interface TextileDashboardData {
  factoryName: string;
  totalMoneyAtRiskUsd: number;
  payrollShortfallMlnUzs: number;
  nextPayrollDays: number;
  avgWorkforceLoadPct: number;
  redOrdersCount: number;
  yellowOrdersCount: number;
  greenOrdersCount: number;
  missingOperatorsCount: number;
  idleLinesCount: number;
  pripiskaAlert: PripiskaAlert;
  orders: TextileOrder[];
  riskTimeline: RiskCashDayPoint[];
  workforce: WorkforceRoleMetric[];
  subcontractors: SubcontractorUnit[];
  messages: BrigadirMessage[];
  presets?: BrigadirPreset[];
  dataSourceMode: "live-api" | "deterministic-fallback";
}

export interface IngestInput {
  text: string;
  presetId?: string;
  imageBase64?: string;
  imageName?: string;
  imageDataUrl?: string;
}

export type DashboardViewState =
  | { kind: "loading" }
  | { kind: "busy"; data: TextileDashboardData }
  | { kind: "ready"; data: TextileDashboardData }
  | { kind: "error"; message: string };
