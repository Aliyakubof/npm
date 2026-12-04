import React, { useEffect, useState } from "react";
import { AlertTriangle, Download } from "lucide-react";
import {
  evaluateScenario,
  exportPdfReport,
  exportPitchDeck,
  fetchDiagnostics,
  fetchEvaluations,
  seedReset,
  streamEvaluation,
} from "./features/analyzer/api";
import { EvaluatorPanel } from "./features/analyzer/components/EvaluatorPanel";
import { InspectorPanel } from "./features/analyzer/components/InspectorPanel";
import { TelemetryHeader } from "./features/analyzer/components/TelemetryHeader";
import type {
  ArtifactNotice,
  DomainCategory,
  EvaluationRecord,
  InspectorState,
  SystemDiagnostics,
} from "./features/analyzer/types";

function recordToInspectorState(record: EvaluationRecord): InspectorState {
  return record.source_mode === "live-api"
    ? { kind: "ready", record }
    : { kind: "fallback", record };
}

export function App(): React.JSX.Element {
  const [diagnostics, setDiagnostics] = useState<SystemDiagnostics | null>(null);
  const [items, setItems] = useState<EvaluationRecord[]>([]);
  const [inspector, setInspector] = useState<InspectorState>({ kind: "loading" });
  const [title, setTitle] = useState<string>("Distributed Saga & Idempotent Outbox");
  const [category, setCategory] = useState<DomainCategory>("architecture");
  const [payload, setPayload] = useState<string>(
    "Order pipeline using transactional outbox, WAL persistence, idempotency key validation, and circuit-breaker fallback with 5s timeout."
  );
  const [busy, setBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<ArtifactNotice | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function refreshAll(preferred?: EvaluationRecord): Promise<void> {
    setErrorMessage(null);
    try {
      const [diagData, itemsData] = await Promise.all([
        fetchDiagnostics(),
        fetchEvaluations(),
      ]);
      setDiagnostics(diagData);
      setItems(itemsData);
      const next = preferred ?? itemsData[0];
      if (next) {
        setInspector(recordToInspectorState(next));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect to backend API";
      setErrorMessage(msg);
      setInspector({ kind: "error", message: msg });
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  async function handleRunSync(): Promise<void> {
    setBusy(true);
    setErrorMessage(null);
    try {
      const created = await evaluateScenario({ title, category, payload });
      await refreshAll(created);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Evaluation request failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRunStream(): Promise<void> {
    setBusy(true);
    setErrorMessage(null);
    let streamBuffer = "";
    let streamMode = "initializing";
    setInspector({ kind: "streaming", mode: streamMode, buffer: "" });
    try {
      await streamEvaluation(
        { title, category, payload },
        {
          onStatus: (mode) => {
            streamMode = mode;
            setInspector({ kind: "streaming", mode: streamMode, buffer: streamBuffer });
          },
          onDelta: (chunk) => {
            streamBuffer += chunk;
            setInspector({ kind: "streaming", mode: streamMode, buffer: streamBuffer });
          },
          onCompleted: (record) => {
            void refreshAll(record);
          },
        }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Streaming evaluation failed";
      setErrorMessage(msg);
      setInspector({ kind: "error", message: msg });
    } finally {
      setBusy(false);
    }
  }

  async function handleSeedReset(): Promise<void> {
    setBusy(true);
    setErrorMessage(null);
    try {
      const seeded = await seedReset();
      await refreshAll(seeded[0]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Seed operation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportDeck(): Promise<void> {
    setBusy(true);
    setErrorMessage(null);
    try {
      const deck = await exportPitchDeck();
      setNotice({
        label: "Pitch Deck (.pptx)",
        downloadUrl: deck.download_url,
        meta: `${deck.slide_count} slides from ${deck.generated_from_records} records`,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Pitch deck export failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportPdf(): Promise<void> {
    setBusy(true);
    setErrorMessage(null);
    try {
      const pdf = await exportPdfReport();
      setNotice({
        label: "Executive Report (.pdf)",
        downloadUrl: pdf.download_url,
        meta: `${pdf.page_count} page(s) from ${pdf.generated_from_records} records`,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "PDF report export failed");
    } finally {
      setBusy(false);
    }
  }

  const selectedId =
    inspector.kind === "ready" || inspector.kind === "fallback" ? inspector.record.id : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <TelemetryHeader
        diagnostics={diagnostics}
        busy={busy}
        onSeedReset={() => void handleSeedReset()}
        onExportDeck={() => void handleExportDeck()}
        onExportPdf={() => void handleExportPdf()}
      />

      {errorMessage && (
        <div className="mx-6 mt-4 px-4 py-2.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {notice && (
        <div className="mx-6 mt-4 px-4 py-2.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs font-mono flex flex-wrap items-center justify-between gap-2">
          <span>
            {notice.label} ready ({notice.meta})
          </span>
          <div className="flex items-center gap-4">
            <a
              href={notice.downloadUrl}
              download
              className="inline-flex items-center gap-1.5 text-emerald-100 hover:text-white underline font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Download Artifact
            </a>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-300 hover:text-white underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        <EvaluatorPanel
          title={title}
          category={category}
          payload={payload}
          items={items}
          selectedId={selectedId}
          busy={busy}
          onTitleChange={setTitle}
          onCategoryChange={setCategory}
          onPayloadChange={setPayload}
          onRunSync={() => void handleRunSync()}
          onRunStream={() => void handleRunStream()}
          onSelect={(record) => setInspector(recordToInspectorState(record))}
        />
        <InspectorPanel state={inspector} />
      </main>
    </div>
  );
}

export default App;
