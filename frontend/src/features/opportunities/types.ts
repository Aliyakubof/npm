import type { Lang } from "../../i18n/translations";
import type { SourceMode } from "../textile/types";

export type CandidateStatus = "NEW" | "INTERVIEW" | "HIRED" | "REJECTED";
export type CandidateStatusAction = "INTERVIEW" | "HIRED" | "REJECTED";

export interface FactoryProfile {
  factoryName: string;
  region: string;
  specialization: string;
  contactPhone: string;
  telegramChannel: string;
}

export interface LocalizedCopy {
  uz: string;
  ru: string;
  en: string;
}

export interface SkillGapItem {
  skillCode: string;
  skillLabel: LocalizedCopy;
  requiredCount: number;
  presentCount: number;
  missingCount: number;
  penaltyPctPerWorker: number;
  dailyCapacityLossPct: number;
  dailyLostUnits: number;
  dailyLossUzs: number;
}

export interface SkillsGapData {
  factoryName: string;
  totalMissingWorkers: number;
  totalDailyLostUnits: number;
  totalDailyLossUzs: number;
  items: SkillGapItem[];
}

export interface CandidateApplyPayload {
  fullName: string;
  phone: string;
  skill: string;
  experienceYears: number;
  note: string;
}

export interface CandidateRecord {
  id: number;
  fullName: string;
  phone: string;
  skill: string;
  skillLabel: LocalizedCopy;
  experienceYears: number;
  note: string;
  status: CandidateStatus;
  createdAt: string;
}

export interface CandidateStatusUpdateResult {
  candidate: CandidateRecord;
  skillUpdated: boolean;
  newPresent: number | null;
  requiredCount: number | null;
  updatedOrderId: string | null;
  updatedDelayDays: number | null;
  message: LocalizedCopy;
}

export interface JobPostResult {
  skill: string;
  lang: Lang;
  missingCount: number;
  postText: string;
  sourceMode: SourceMode;
  telegramChannel: string;
  telegramUrl: string;
  applyUrl: string;
  sentLive: boolean;
  telegramSentLive: boolean;
  postUrl: string | null;
  telegramError: string | null;
  deliveryStatus: string;
}

export interface ShowcaseLineItem {
  orderId: string;
  lineId: string;
  productNameEn: string;
  businessModel: string;
  totalQty: number;
  dailyCapacityQty: number;
}

export interface BuyerBriefData {
  factoryName: string;
  region: string;
  specialization: string;
  contactPhone: string;
  totalDailyCapacityUnits: number;
  activeOrdersCount: number;
  onTimePct: number;
  totalPresentWorkers: number;
  totalRequiredWorkers: number;
  coreProductsEn: string[];
  showcaseLines: ShowcaseLineItem[];
  buyerLetterEn: string;
}

export interface GrantItem {
  grantId: string;
  title: LocalizedCopy;
  benefit: LocalizedCopy;
  deadline: LocalizedCopy;
  requirements: LocalizedCopy;
  fitReason: LocalizedCopy;
  fitBadge: boolean;
  sourceUrl: string;
  lastVerified: string;
  isDemo: boolean;
}

export interface GrantDraftResult {
  grantId: string;
  lang: Lang;
  draftText: string;
  sourceMode: SourceMode;
  isDemo: boolean;
}

export interface AgentStepLog {
  stepId: string;
  done: boolean;
  message: LocalizedCopy;
  detail: LocalizedCopy;
}

export interface AgentPlanData {
  headline: LocalizedCopy;
  summary: LocalizedCopy;
  missingWorkers: number;
  affectedRolesCount: number;
  telegramChannel: string;
  topGrantId: string;
}

export interface AgentRunResult {
  status: "completed";
  lang: Lang;
  steps: AgentStepLog[];
  telegramChannel: string;
  telegramUrl: string;
  applyUrl: string;
  sentLive: boolean;
  telegramSentLive: boolean;
  postUrl: string | null;
  telegramError: string | null;
  jobPostPreview: string;
  pq407DraftPreview: string;
  passportReady: boolean;
  sourceMode: SourceMode;
}
