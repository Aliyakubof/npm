import type { Lang } from "../../i18n/translations";
import type { SourceMode } from "../textile/types";
import type {
  BuyerBriefData,
  GrantDraftResult,
  GrantItem,
  JobPostResult,
  LocalizedCopy,
  SkillsGapData,
} from "./types";

interface RawSkillsGapResponse {
  factory_name: string;
  total_missing_workers: number;
  total_daily_lost_units: number;
  total_daily_loss_uzs: number;
  items: Array<{
    skill_code: string;
    skill_label: LocalizedCopy;
    required_count: number;
    present_count: number;
    missing_count: number;
    penalty_pct_per_worker: number;
    daily_capacity_loss_pct: number;
    daily_lost_units: number;
    daily_loss_uzs: number;
  }>;
}

interface RawJobPostResponse {
  skill: string;
  lang: Lang;
  missing_count: number;
  post_text: string;
  source_mode: SourceMode;
}

interface RawBuyerBriefResponse {
  factory_name: string;
  total_daily_capacity_units: number;
  active_orders_count: number;
  on_time_pct: number;
  total_present_workers: number;
  total_required_workers: number;
  buyer_letter_en: string;
}

interface RawGrantsResponse {
  grants: Array<{
    grant_id: string;
    title: LocalizedCopy;
    benefit: LocalizedCopy;
    deadline: LocalizedCopy;
    requirements: LocalizedCopy;
    fit_reason: LocalizedCopy;
    fit_badge: boolean;
    source_url: string;
    last_verified: string;
    is_demo: boolean;
  }>;
}

interface RawGrantDraftResponse {
  grant_id: string;
  lang: Lang;
  draft_text: string;
  source_mode: SourceMode;
  is_demo: boolean;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string };
    if (typeof body.detail === "string" && body.detail.trim()) {
      return body.detail;
    }
  } catch {
    // Plain fallback
  }
  return fallback;
}

export async function fetchSkillsGap(): Promise<SkillsGapData> {
  const res = await fetch("/api/opportunities/skills-gap", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawSkillsGapResponse;
  return {
    factoryName: raw.factory_name,
    totalMissingWorkers: raw.total_missing_workers,
    totalDailyLostUnits: raw.total_daily_lost_units,
    totalDailyLossUzs: raw.total_daily_loss_uzs,
    items: raw.items.map((item) => ({
      skillCode: item.skill_code,
      skillLabel: item.skill_label,
      requiredCount: item.required_count,
      presentCount: item.present_count,
      missingCount: item.missing_count,
      penaltyPctPerWorker: item.penalty_pct_per_worker,
      dailyCapacityLossPct: item.daily_capacity_loss_pct,
      dailyLostUnits: item.daily_lost_units,
      dailyLossUzs: item.daily_loss_uzs,
    })),
  };
}

export async function generateJobPost(skill: string, lang: Lang): Promise<JobPostResult> {
  const res = await fetch("/api/opportunities/job-post", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skill, lang }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawJobPostResponse;
  return {
    skill: raw.skill,
    lang: raw.lang,
    missingCount: raw.missing_count,
    postText: raw.post_text,
    sourceMode: raw.source_mode,
  };
}

export async function fetchBuyerBrief(): Promise<BuyerBriefData> {
  const res = await fetch("/api/opportunities/buyer-brief", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawBuyerBriefResponse;
  return {
    factoryName: raw.factory_name,
    totalDailyCapacityUnits: raw.total_daily_capacity_units,
    activeOrdersCount: raw.active_orders_count,
    onTimePct: raw.on_time_pct,
    totalPresentWorkers: raw.total_present_workers,
    totalRequiredWorkers: raw.total_required_workers,
    buyerLetterEn: raw.buyer_letter_en,
  };
}

export async function downloadFactoryPassport(lang: Lang): Promise<void> {
  const res = await fetch("/api/opportunities/factory-passport", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `factory_passport_${lang}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

export async function fetchGrants(): Promise<GrantItem[]> {
  const res = await fetch("/api/opportunities/grants", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawGrantsResponse;
  return raw.grants.map((g) => ({
    grantId: g.grant_id,
    title: g.title,
    benefit: g.benefit,
    deadline: g.deadline,
    requirements: g.requirements,
    fitReason: g.fit_reason,
    fitBadge: g.fit_badge,
    sourceUrl: g.source_url,
    lastVerified: g.last_verified,
    isDemo: g.is_demo,
  }));
}

export async function generateGrantDraft(
  grantId: string,
  lang: Lang
): Promise<GrantDraftResult> {
  const res = await fetch("/api/opportunities/grant-draft", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grant_id: grantId, lang }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawGrantDraftResponse;
  return {
    grantId: raw.grant_id,
    lang: raw.lang,
    draftText: raw.draft_text,
    sourceMode: raw.source_mode,
    isDemo: raw.is_demo,
  };
}
