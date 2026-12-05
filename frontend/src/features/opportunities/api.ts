import type { Lang } from "../../i18n/translations";
import type { SourceMode } from "../textile/types";
import type {
  AgentPlanData,
  AgentRunResult,
  BuyerBriefData,
  CandidateApplyPayload,
  CandidateRecord,
  CandidateStatus,
  CandidateStatusAction,
  CandidateStatusUpdateResult,
  FactoryProfile,
  GrantDraftResult,
  GrantItem,
  JobPostResult,
  LocalizedCopy,
  ShowcaseLineItem,
  SkillsGapData,
} from "./types";

interface RawFactoryProfile {
  factory_name: string;
  region: string;
  specialization: string;
  contact_phone: string;
  telegram_channel: string;
}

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

interface RawCandidateRecord {
  id: number;
  full_name: string;
  phone: string;
  skill: string;
  skill_label: LocalizedCopy;
  experience_years: number;
  note: string;
  status: CandidateStatus;
  created_at: string;
}

interface RawCandidatesListResponse {
  candidates: RawCandidateRecord[];
}

interface RawCandidateStatusUpdateResponse {
  candidate: RawCandidateRecord;
  skill_updated: boolean;
  new_present: number | null;
  required_count: number | null;
  updated_order_id: string | null;
  updated_delay_days: number | null;
  message: LocalizedCopy;
}

interface RawJobPostResponse {
  skill: string;
  lang: Lang;
  missing_count: number;
  post_text: string;
  source_mode: SourceMode;
  telegram_channel: string;
  telegram_url: string;
  apply_url: string;
  sent_live: boolean;
  telegram_sent_live: boolean;
  post_url: string | null;
  telegram_error: string | null;
  delivery_status: string;
}

interface RawBuyerBriefResponse {
  factory_name: string;
  region: string;
  specialization: string;
  contact_phone: string;
  total_daily_capacity_units: number;
  active_orders_count: number;
  on_time_pct: number;
  total_present_workers: number;
  total_required_workers: number;
  core_products_en: string[];
  showcase_lines: Array<{
    order_id: string;
    line_id: string;
    product_name_en: string;
    business_model: string;
    total_qty: number;
    daily_capacity_qty: number;
  }>;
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

interface RawAgentPlanResponse {
  headline: LocalizedCopy;
  summary: LocalizedCopy;
  missing_workers: number;
  affected_roles_count: number;
  telegram_channel: string;
  top_grant_id: string;
}

interface RawAgentRunResponse {
  status: "completed";
  lang: Lang;
  steps: Array<{
    step_id: string;
    done: boolean;
    message: LocalizedCopy;
    detail: LocalizedCopy;
  }>;
  telegram_channel: string;
  telegram_url: string;
  apply_url: string;
  sent_live: boolean;
  telegram_sent_live: boolean;
  post_url: string | null;
  telegram_error: string | null;
  job_post_preview: string;
  pq407_draft_preview: string;
  passport_ready: boolean;
  source_mode: SourceMode;
}

function mapCandidate(raw: RawCandidateRecord): CandidateRecord {
  return {
    id: raw.id,
    fullName: raw.full_name,
    phone: raw.phone,
    skill: raw.skill,
    skillLabel: raw.skill_label,
    experienceYears: raw.experience_years,
    note: raw.note,
    status: raw.status,
    createdAt: raw.created_at,
  };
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

function mapFactoryProfile(raw: RawFactoryProfile): FactoryProfile {
  return {
    factoryName: raw.factory_name,
    region: raw.region,
    specialization: raw.specialization,
    contactPhone: raw.contact_phone,
    telegramChannel: raw.telegram_channel,
  };
}

export async function fetchFactoryProfile(): Promise<FactoryProfile> {
  const res = await fetch("/api/opportunities/factory-profile");
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawFactoryProfile;
  return mapFactoryProfile(raw);
}

export async function updateFactoryProfile(payload: FactoryProfile): Promise<FactoryProfile> {
  const res = await fetch("/api/opportunities/factory-profile", {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      factory_name: payload.factoryName,
      region: payload.region,
      specialization: payload.specialization,
      contact_phone: payload.contactPhone,
      telegram_channel: payload.telegramChannel,
    }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawFactoryProfile;
  return mapFactoryProfile(raw);
}

export async function submitCandidateApplication(
  payload: CandidateApplyPayload
): Promise<CandidateRecord> {
  const res = await fetch("/api/opportunities/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: payload.fullName,
      phone: payload.phone,
      skill: payload.skill,
      experience_years: payload.experienceYears,
      note: payload.note,
    }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawCandidateRecord;
  return mapCandidate(raw);
}

export async function fetchCandidates(): Promise<CandidateRecord[]> {
  const res = await fetch("/api/opportunities/candidates", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawCandidatesListResponse;
  return (raw.candidates ?? []).map(mapCandidate);
}

export async function updateCandidateStatus(
  candidateId: number,
  status: CandidateStatusAction
): Promise<CandidateStatusUpdateResult> {
  const res = await fetch(`/api/opportunities/candidates/${candidateId}/status`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawCandidateStatusUpdateResponse;
  return {
    candidate: mapCandidate(raw.candidate),
    skillUpdated: raw.skill_updated,
    newPresent: raw.new_present,
    requiredCount: raw.required_count,
    updatedOrderId: raw.updated_order_id,
    updatedDelayDays: raw.updated_delay_days,
    message: raw.message,
  };
}

export async function fetchAgentPlan(): Promise<AgentPlanData> {
  const res = await fetch("/api/opportunities/agent/plan", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawAgentPlanResponse;
  return {
    headline: raw.headline,
    summary: raw.summary,
    missingWorkers: raw.missing_workers,
    affectedRolesCount: raw.affected_roles_count,
    telegramChannel: raw.telegram_channel,
    topGrantId: raw.top_grant_id,
  };
}

export async function runAutopilotAgent(lang: Lang): Promise<AgentRunResult> {
  const res = await fetch("/api/opportunities/agent/run", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, `HTTP ${res.status}`));
  }
  const raw = (await res.json()) as RawAgentRunResponse;
  return {
    status: raw.status,
    lang: raw.lang,
    steps: raw.steps.map((s) => ({
      stepId: s.step_id,
      done: s.done,
      message: s.message,
      detail: s.detail,
    })),
    telegramChannel: raw.telegram_channel,
    telegramUrl: raw.telegram_url,
    applyUrl: raw.apply_url,
    sentLive: Boolean(raw.sent_live ?? raw.telegram_sent_live),
    telegramSentLive: Boolean(raw.sent_live ?? raw.telegram_sent_live),
    postUrl: raw.post_url ?? null,
    telegramError: raw.telegram_error ?? null,
    jobPostPreview: raw.job_post_preview,
    pq407DraftPreview: raw.pq407_draft_preview,
    passportReady: raw.passport_ready,
    sourceMode: raw.source_mode,
  };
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
    body: JSON.stringify({ skill, lang, send_to_telegram: true }),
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
    telegramChannel: raw.telegram_channel,
    telegramUrl: raw.telegram_url,
    applyUrl: raw.apply_url,
    sentLive: Boolean(raw.sent_live ?? raw.telegram_sent_live),
    telegramSentLive: Boolean(raw.sent_live ?? raw.telegram_sent_live),
    postUrl: raw.post_url ?? null,
    telegramError: raw.telegram_error ?? null,
    deliveryStatus: raw.delivery_status,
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
  const showcaseLines: ShowcaseLineItem[] = (raw.showcase_lines ?? []).map((line) => ({
    orderId: line.order_id,
    lineId: line.line_id,
    productNameEn: line.product_name_en,
    businessModel: line.business_model,
    totalQty: line.total_qty,
    dailyCapacityQty: line.daily_capacity_qty,
  }));
  return {
    factoryName: raw.factory_name,
    region: raw.region,
    specialization: raw.specialization,
    contactPhone: raw.contact_phone,
    totalDailyCapacityUnits: raw.total_daily_capacity_units,
    activeOrdersCount: raw.active_orders_count,
    onTimePct: raw.on_time_pct,
    totalPresentWorkers: raw.total_present_workers,
    totalRequiredWorkers: raw.total_required_workers,
    coreProductsEn: raw.core_products_en ?? [],
    showcaseLines,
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
