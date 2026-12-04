import type { SourceMode } from "../textile/types";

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

export interface JobPostResult {
  skill: string;
  lang: "uz" | "ru" | "en";
  missingCount: number;
  postText: string;
  sourceMode: SourceMode;
}

export interface BuyerBriefData {
  factoryName: string;
  totalDailyCapacityUnits: number;
  activeOrdersCount: number;
  onTimePct: number;
  totalPresentWorkers: number;
  totalRequiredWorkers: number;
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
  lang: "uz" | "ru" | "en";
  draftText: string;
  sourceMode: SourceMode;
  isDemo: boolean;
}
