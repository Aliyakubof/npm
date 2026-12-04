import {
  adaptBackendDashboard,
  type BackendDashboardResponse,
  type BackendIngestResponse,
} from "./adapter";
import {
  createInitialDashboard,
  runLocalDeterministicIngest,
} from "./data/simulator";
import type { IngestInput, TextileDashboardData } from "./types";

interface HealthResponseStub {
  live_api_configured?: boolean;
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

export async function checkLiveAiMode(): Promise<boolean> {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) {
      return false;
    }
    const data = (await res.json()) as HealthResponseStub;
    return Boolean(data.live_api_configured);
  } catch {
    return false;
  }
}

export async function loadTextileDashboard(): Promise<TextileDashboardData> {
  try {
    const res = await fetch("/api/textile/dashboard");
    if (res.ok) {
      const raw = (await res.json()) as BackendDashboardResponse;
      return adaptBackendDashboard(raw);
    }
  } catch {
    // Fallback to local dataset when offline
  }
  return createInitialDashboard();
}

export async function ingestBrigadirReport(
  current: TextileDashboardData,
  input: IngestInput
): Promise<TextileDashboardData> {
  try {
    const res = await fetch("/api/textile/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender_name: "Brigadir (Namangan)",
        channel: input.imageBase64 ? "ledger_photo" : "telegram_text",
        message_text: input.text,
        image_base64: input.imageBase64 ?? null,
        image_mime_type: detectImageMime(input.imageBase64),
      }),
    });
    if (res.ok) {
      const raw = (await res.json()) as BackendIngestResponse;
      return adaptBackendDashboard(raw.dashboard);
    }
  } catch {
    // Fallback to local deterministic ingest
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
  return runLocalDeterministicIngest(current, input);
}

export async function resetTextileDemo(): Promise<TextileDashboardData> {
  try {
    const res = await fetch("/api/textile/reset", { method: "POST" });
    if (res.ok) {
      const raw = (await res.json()) as BackendDashboardResponse;
      return adaptBackendDashboard(raw);
    }
  } catch {
    // Fallback
  }
  return createInitialDashboard();
}
