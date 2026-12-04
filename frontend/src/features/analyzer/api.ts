import type {
  EvaluationRecord,
  EvaluationRequest,
  PdfReportResponse,
  PitchDeckResponse,
  SystemDiagnostics,
} from "./types";

async function parseJsonOrThrow<T>(response: Response, fallbackError: string): Promise<T> {
  if (!response.ok) {
    throw new Error(`${fallbackError} (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

export async function fetchDiagnostics(): Promise<SystemDiagnostics> {
  const res = await fetch("/api/health");
  return parseJsonOrThrow<SystemDiagnostics>(res, "Failed to load diagnostics");
}

export async function fetchEvaluations(): Promise<EvaluationRecord[]> {
  const res = await fetch("/api/analyzer/items");
  return parseJsonOrThrow<EvaluationRecord[]>(res, "Failed to load evaluations");
}

export async function evaluateScenario(req: EvaluationRequest): Promise<EvaluationRecord> {
  const res = await fetch("/api/analyzer/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  return parseJsonOrThrow<EvaluationRecord>(res, "Evaluation failed");
}

export interface StreamCallbacks {
  onStatus: (mode: string) => void;
  onDelta: (chunk: string) => void;
  onCompleted: (record: EvaluationRecord) => void;
}

export async function streamEvaluation(
  req: EvaluationRequest,
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch("/api/analyzer/evaluate/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Stream request failed (HTTP ${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      let eventName = "message";
      let dataRaw = "";
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataRaw += line.slice(5).trim();
        }
      }
      if (!dataRaw) {
        continue;
      }
      const parsed = JSON.parse(dataRaw) as Record<string, unknown>;
      if (eventName === "status") {
        callbacks.onStatus(String(parsed.mode ?? "deterministic-fallback"));
      } else if (eventName === "delta") {
        callbacks.onDelta(String(parsed.text ?? ""));
      } else if (eventName === "completed") {
        callbacks.onCompleted(parsed as unknown as EvaluationRecord);
      } else if (eventName === "error") {
        throw new Error(String(parsed.message ?? "Streaming failed"));
      }
    }
  }
}

export async function seedReset(): Promise<EvaluationRecord[]> {
  const res = await fetch("/api/system/seed", { method: "POST" });
  return parseJsonOrThrow<EvaluationRecord[]>(res, "Seed reset failed");
}

export async function exportPitchDeck(): Promise<PitchDeckResponse> {
  const res = await fetch("/api/system/pitch-deck", { method: "POST" });
  return parseJsonOrThrow<PitchDeckResponse>(res, "Pitch deck export failed");
}

export async function exportPdfReport(): Promise<PdfReportResponse> {
  const res = await fetch("/api/system/report-pdf", { method: "POST" });
  return parseJsonOrThrow<PdfReportResponse>(res, "PDF report export failed");
}
