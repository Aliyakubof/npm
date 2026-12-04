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

interface OpenApiSchemaStub {
  paths?: Record<string, unknown>;
}

interface HealthResponseStub {
  live_api_configured?: boolean;
}

let cachedTextileApiAvailable: boolean | null = null;

async function hasTextileEndpoints(): Promise<boolean> {
  if (cachedTextileApiAvailable !== null) {
    return cachedTextileApiAvailable;
  }
  try {
    const res = await fetch("/openapi.json");
    if (!res.ok) {
      cachedTextileApiAvailable = false;
      return false;
    }
    const spec = (await res.json()) as OpenApiSchemaStub;
    cachedTextileApiAvailable = Boolean(spec.paths && "/api/textile/dashboard" in spec.paths);
    return cachedTextileApiAvailable;
  } catch {
    cachedTextileApiAvailable = false;
    return false;
  }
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
  const apiReady = await hasTextileEndpoints();
  if (apiReady) {
    try {
      const res = await fetch("/api/textile/dashboard");
      if (res.ok) {
        const raw = (await res.json()) as BackendDashboardResponse;
        return adaptBackendDashboard(raw);
      }
    } catch {
      // Fallback to local dataset
    }
  }
  return createInitialDashboard();
}

export async function ingestBrigadirReport(
  current: TextileDashboardData,
  input: IngestInput
): Promise<TextileDashboardData> {
  const apiReady = await hasTextileEndpoints();
  if (apiReady) {
    try {
      const res = await fetch("/api/textile/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_name: "Brigadir (Namangan)",
          channel: input.imageBase64 ? "ledger_photo" : "telegram_text",
          message_text: input.text,
          image_base64: input.imageBase64 ?? null,
          image_mime_type: input.imageBase64 ? "image/png" : null,
        }),
      });
      if (res.ok) {
        const raw = (await res.json()) as BackendIngestResponse;
        return adaptBackendDashboard(raw.dashboard);
      }
    } catch {
      // Fallback to local deterministic ingest
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
  return runLocalDeterministicIngest(current, input);
}

export async function resetTextileDemo(): Promise<TextileDashboardData> {
  const apiReady = await hasTextileEndpoints();
  if (apiReady) {
    try {
      const res = await fetch("/api/textile/reset", { method: "POST" });
      if (res.ok) {
        const raw = (await res.json()) as BackendDashboardResponse;
        return adaptBackendDashboard(raw);
      }
    } catch {
      // Fallback
    }
  }
  return createInitialDashboard();
}
