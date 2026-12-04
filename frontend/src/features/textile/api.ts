import {
  adaptDashboard,
  adaptParsedReport,
  adaptPulseActionResponse,
  adaptPulseResponse,
  adaptSimulation,
  adaptTelegramStatus,
  adaptTelegramSync,
  type RawApplyResponse,
  type RawDashboardResponse,
  type RawIngestResponse,
  type RawPulseActionResponse,
  type RawPulseResponse,
  type RawSimulationResponse,
  type RawTelegramStatus,
  type RawTelegramSyncResponse,
} from "./adapter";
import type {
  DashboardData,
  IngestInputPayload,
  ParsedReport,
  PulseActionResult,
  PulseActionType,
  PulseData,
  PulseMoodType,
  SimulationRequestPayload,
  SimulationResult,
  TelegramStatus,
  TelegramSyncResult,
} from "./types";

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

export async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch("/api/textile/dashboard");
  if (!res.ok) {
    throw new Error(`Server javob bermadi (${res.status})`);
  }
  const raw = (await res.json()) as RawDashboardResponse;
  return adaptDashboard(raw);
}

export async function fetchTelegramStatus(): Promise<TelegramStatus> {
  try {
    const res = await fetch("/api/textile/telegram/status");
    if (res.ok) {
      return adaptTelegramStatus((await res.json()) as RawTelegramStatus);
    }
  } catch {
    // Graceful offline status
  }
  return {
    configured: false,
    mode: "simulator-only",
    botUsername: null,
    botLink: null,
    pollingActive: false,
    managerChatCount: 0,
    hintUz: "Oflayn rejim, Telegram simulyatori tayyor.",
  };
}

export async function triggerTelegramSync(): Promise<TelegramSyncResult> {
  const res = await fetch("/api/textile/telegram/poll-once", { method: "POST" });
  if (!res.ok) {
    throw new Error(`Telegram tekshiruvida xatolik (${res.status})`);
  }
  const raw = (await res.json()) as RawTelegramSyncResponse;
  return adaptTelegramSync(raw);
}

export async function submitBrigadirReport(
  input: IngestInputPayload
): Promise<{ parsed: ParsedReport; dashboard: DashboardData; alertCount: number }> {
  const channel =
    input.channel ??
    (input.imageBase64 ? "ledger_photo" : input.audioBase64 ? "telegram_voice" : "telegram_text");

  const res = await fetch("/api/textile/ingest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sender_name: input.senderName ?? "Brigadir (Namangan)",
      channel,
      message_text: input.text,
      image_base64: input.imageBase64 ?? null,
      image_mime_type: detectImageMime(input.imageBase64),
      audio_base64: input.audioBase64 ?? null,
      audio_mime_type: detectAudioMime(input.audioBase64),
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Hisobot yuborishda xatolik (${res.status})`);
  }
  const raw = (await res.json()) as RawIngestResponse;
  return {
    parsed: adaptParsedReport(raw.parsed),
    dashboard: adaptDashboard(raw.dashboard),
    alertCount: raw.new_alerts.length,
  };
}

export async function runWhatIfSimulation(
  payload: SimulationRequestPayload
): Promise<SimulationResult> {
  const res = await fetch("/api/textile/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Sinov hisoblashda xatolik (${res.status})`);
  }
  const raw = (await res.json()) as RawSimulationResponse;
  return adaptSimulation(raw);
}

export async function applyWhatIfDecision(
  payload: SimulationRequestPayload
): Promise<{ simulation: SimulationResult; dashboard: DashboardData }> {
  const res = await fetch("/api/textile/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Qarorni saqlashda xatolik (${res.status})`);
  }
  const raw = (await res.json()) as RawApplyResponse;
  return {
    simulation: adaptSimulation(raw.simulation),
    dashboard: adaptDashboard(raw.dashboard),
  };
}

export async function resetDemoState(): Promise<DashboardData> {
  const res = await fetch("/api/textile/reset", { method: "POST" });
  if (!res.ok) {
    throw new Error(`Asl holatga qaytarib bo'lmadi (${res.status})`);
  }
  const raw = (await res.json()) as RawDashboardResponse;
  return adaptDashboard(raw);
}

export async function downloadArtifact(kind: "pitch-deck" | "report-pdf"): Promise<void> {
  const postRes = await fetch(`/api/textile/${kind}`, { method: "POST" });
  if (!postRes.ok) {
    throw new Error("Faylni yaratib bo'lmadi (agar PowerPointda ochiq bo'lsa, avval yoping).");
  }
  const link = document.createElement("a");
  link.href = `/api/textile/artifacts/${kind}`;
  link.download = kind === "pitch-deck" ? "tekstil_ai_pitch_deck.pptx" : "tekstil_ai_report.pdf";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function fetchPulseData(): Promise<PulseData> {
  const res = await fetch("/api/textile/pulse");
  if (!res.ok) {
    throw new Error(`Jamoa pulsi yuklanmadi (${res.status})`);
  }
  return adaptPulseResponse((await res.json()) as RawPulseResponse);
}

export async function applyPulseAction(
  lineId: string,
  actionType: PulseActionType
): Promise<PulseActionResult> {
  const res = await fetch("/api/textile/pulse/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ line_id: lineId, action_type: actionType }),
  });
  if (!res.ok) {
    throw new Error(`Qarorni qo'llab bo'lmadi (${res.status})`);
  }
  return adaptPulseActionResponse((await res.json()) as RawPulseActionResponse);
}

export async function simulatePulseMood(
  lineId: string,
  mood: PulseMoodType,
  commentUz = ""
): Promise<PulseData> {
  const res = await fetch("/api/textile/pulse/mood-sim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ line_id: lineId, mood, comment_uz: commentUz }),
  });
  if (!res.ok) {
    throw new Error(`Puls javobini yozib bo'lmadi (${res.status})`);
  }
  return adaptPulseResponse((await res.json()) as RawPulseResponse);
}
