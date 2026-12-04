import {
  adaptDashboard,
  adaptParsedReport,
  adaptSimulation,
  adaptTelegramStatus,
  adaptTelegramSync,
  type RawApplyResponse,
  type RawDashboardResponse,
  type RawIngestResponse,
  type RawSimulationResponse,
  type RawTelegramStatus,
  type RawTelegramSyncResponse,
} from "./adapter";
import type {
  DashboardData,
  DashboardFetchResult,
  FactorySettingsUpdateInput,
  IngestInputPayload,
  OrderCreateInput,
  OrderUpdateInput,
  ParsedReport,
  SimulationRequestPayload,
  SimulationResult,
  SkillUpsertInput,
  SubcontractorCreateInput,
  TelegramStatus,
  TelegramSyncResult,
} from "./types";

export class UnauthorizedError extends Error {
  constructor(message = "Avval tizimga kiring.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

function detectImageMime(dataUrl?: string): "image/png" | "image/jpeg" | "image/webp" | null {
  if (!dataUrl) {
    return null;
  }
  if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")) {
    return "image/jpeg";
  }
  if (dataUrl.startsWith("data:image/webp")) {
    return "image/webp";
  }
  return "image/png";
}

function detectAudioMime(
  dataUrl?: string
):
  | "audio/ogg"
  | "audio/webm"
  | "audio/mp3"
  | "audio/wav"
  | "audio/mpeg"
  | "audio/m4a"
  | "audio/opus"
  | null {
  if (!dataUrl) {
    return null;
  }
  if (dataUrl.startsWith("data:audio/webm")) {
    return "audio/webm";
  }
  if (dataUrl.startsWith("data:audio/wav")) {
    return "audio/wav";
  }
  if (dataUrl.startsWith("data:audio/m4a") || dataUrl.startsWith("data:audio/mp4")) {
    return "audio/m4a";
  }
  if (dataUrl.startsWith("data:audio/opus")) {
    return "audio/opus";
  }
  if (dataUrl.startsWith("data:audio/mpeg") || dataUrl.startsWith("data:audio/mp3")) {
    return "audio/mpeg";
  }
  return "audio/ogg";
}

async function parseErrorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string };
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
  } catch {
    // Plain text fallback
  }
  return fallback;
}

async function requestJson<T>(url: string, init?: RequestInit, fallbackErr = "Server xatoligi"): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    ...init,
  });
  if (res.status === 401) {
    throw new UnauthorizedError(await parseErrorDetail(res, "Sessiya tugagan, qayta kiring."));
  }
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res, `${fallbackErr} (${res.status})`));
  }
  return (await res.json()) as T;
}

export async function fetchDashboardIfChanged(
  etag: string | null
): Promise<DashboardFetchResult> {
  const headers: Record<string, string> = {};
  if (etag) {
    headers["If-None-Match"] = etag;
  }
  const res = await fetch("/api/textile/dashboard", {
    credentials: "same-origin",
    headers,
  });
  if (res.status === 401) {
    throw new UnauthorizedError("Sessiya tugagan, qayta kiring.");
  }
  if (res.status === 304) {
    return { changed: false };
  }
  if (!res.ok) {
    throw new Error(`Server javob bermadi (${res.status})`);
  }
  const nextEtag = res.headers.get("ETag");
  const raw = (await res.json()) as RawDashboardResponse;
  return {
    changed: true,
    data: adaptDashboard(raw),
    etag: nextEtag,
  };
}

export async function fetchDashboard(): Promise<{ data: DashboardData; etag: string | null }> {
  const result = await fetchDashboardIfChanged(null);
  if (!result.changed) {
    throw new Error("Kutilmagan 304 javobi.");
  }
  return { data: result.data, etag: result.etag };
}

export async function fetchTelegramStatus(): Promise<TelegramStatus> {
  const res = await fetch("/api/textile/telegram/status", { credentials: "same-origin" });
  if (res.status === 401) {
    throw new UnauthorizedError("Sessiya tugagan.");
  }
  if (res.ok) {
    return adaptTelegramStatus((await res.json()) as RawTelegramStatus);
  }
  return {
    configured: false,
    mode: "simulator-only",
    botUsername: null,
    botLink: null,
    pollingActive: false,
    managerChatCount: 0,
    hintUz: "Telegram holatini tekshirib bo'lmadi.",
  };
}

export async function triggerTelegramSync(): Promise<TelegramSyncResult> {
  const raw = await requestJson<RawTelegramSyncResponse>(
    "/api/textile/telegram/poll-once",
    { method: "POST" },
    "Telegram tekshiruvida xatolik"
  );
  return adaptTelegramSync(raw);
}

export async function submitBrigadirReport(
  input: IngestInputPayload
): Promise<{ parsed: ParsedReport; dashboard: DashboardData; alertCount: number }> {
  const channel =
    input.channel ??
    (input.imageBase64 ? "ledger_photo" : input.audioBase64 ? "telegram_voice" : "telegram_text");

  const raw = await requestJson<RawIngestResponse>(
    "/api/textile/ingest",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender_name: input.senderName ?? "Brigadir",
        channel,
        message_text: input.text,
        order_id_hint: input.orderIdHint ?? null,
        image_base64: input.imageBase64 ?? null,
        image_mime_type: detectImageMime(input.imageBase64),
        audio_base64: input.audioBase64 ?? null,
        audio_mime_type: detectAudioMime(input.audioBase64),
      }),
    },
    "Hisobot yuborishda xatolik"
  );
  return {
    parsed: adaptParsedReport(raw.parsed),
    dashboard: adaptDashboard(raw.dashboard),
    alertCount: raw.new_alerts.length,
  };
}

export async function runWhatIfSimulation(
  payload: SimulationRequestPayload
): Promise<SimulationResult> {
  const raw = await requestJson<RawSimulationResponse>(
    "/api/textile/simulate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Sinov hisoblashda xatolik"
  );
  return adaptSimulation(raw);
}

export async function applyWhatIfDecision(
  payload: SimulationRequestPayload
): Promise<{ simulation: SimulationResult; dashboard: DashboardData }> {
  const raw = await requestJson<RawApplyResponse>(
    "/api/textile/apply",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Qarorni saqlashda xatolik"
  );
  return {
    simulation: adaptSimulation(raw.simulation),
    dashboard: adaptDashboard(raw.dashboard),
  };
}

export async function createOrder(input: OrderCreateInput): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    "/api/textile/orders",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Buyurtma qo'shilmadi"
  );
  return adaptDashboard(raw);
}

export async function updateOrder(
  orderId: string,
  input: OrderUpdateInput
): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    `/api/textile/orders/${encodeURIComponent(orderId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Buyurtma yangilanmadi"
  );
  return adaptDashboard(raw);
}

export async function deleteOrder(orderId: string): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    `/api/textile/orders/${encodeURIComponent(orderId)}`,
    { method: "DELETE" },
    "Buyurtma o'chirilmadi"
  );
  return adaptDashboard(raw);
}

export async function updateFactorySettings(
  input: FactorySettingsUpdateInput
): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    "/api/textile/settings",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Fabrika sozlamalari saqlanmadi"
  );
  return adaptDashboard(raw);
}

export async function upsertSkill(input: SkillUpsertInput): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    "/api/textile/skills",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Xodim turi saqlanmadi"
  );
  return adaptDashboard(raw);
}

export async function deleteSkill(skillCode: string): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    `/api/textile/skills/${encodeURIComponent(skillCode)}`,
    { method: "DELETE" },
    "Xodim turi o'chirilmadi"
  );
  return adaptDashboard(raw);
}

export async function createSubcontractor(
  input: SubcontractorCreateInput
): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    "/api/textile/subcontractors",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Hamkor seh qo'shilmadi"
  );
  return adaptDashboard(raw);
}

export async function deleteSubcontractor(partnerId: string): Promise<DashboardData> {
  const raw = await requestJson<RawDashboardResponse>(
    `/api/textile/subcontractors/${encodeURIComponent(partnerId)}`,
    { method: "DELETE" },
    "Hamkor seh o'chirilmadi"
  );
  return adaptDashboard(raw);
}

export async function downloadArtifact(kind: "pitch-deck" | "report-pdf"): Promise<void> {
  await requestJson<unknown>(
    `/api/textile/${kind}`,
    { method: "POST" },
    "Faylni yaratib bo'lmadi"
  );
  const link = document.createElement("a");
  link.href = `/api/textile/artifacts/${kind}`;
  link.download = kind === "pitch-deck" ? "tekstil_ai_pitch_deck.pptx" : "tekstil_ai_report.pdf";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
