import React from "react";
import {
  Activity,
  Cpu,
  Database,
  FileText,
  Presentation,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import type { SystemDiagnostics } from "../types";

interface TelemetryHeaderProps {
  diagnostics: SystemDiagnostics | null;
  busy: boolean;
  onSeedReset: () => void;
  onExportDeck: () => void;
  onExportPdf: () => void;
}

export function TelemetryHeader({
  diagnostics,
  busy,
  onSeedReset,
  onExportDeck,
  onExportPdf,
}: TelemetryHeaderProps): React.JSX.Element {
  return (
    <header className="border-b border-zinc-800/80 bg-zinc-900/50 backdrop-blur px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
          <Terminal className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-sm font-semibold tracking-tight text-zinc-100">
              {diagnostics?.app_name ?? "HACKATHON COMMAND CORE"}
            </h1>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
              v{diagnostics?.version ?? "1.0.0"}
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            Vertical Slice Skeleton • FastAPI Async + SQLite WAL + Gemini SDK
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800">
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-zinc-400">DB:</span>
          <span className="text-zinc-200">{diagnostics?.db_mode ?? "WAL"}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800">
          <Activity className="h-3.5 w-3.5 text-sky-400" />
          <span className="text-zinc-400">AVG:</span>
          <span className="text-zinc-200">{diagnostics?.avg_latency_ms ?? 0}ms</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800">
          <Cpu className="h-3.5 w-3.5 text-violet-400" />
          <span className="text-zinc-300">{diagnostics?.gemini_model ?? "gemini-4-hydrogen"}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-emerald-300">
            {diagnostics?.live_api_configured ? "LIVE+FALLBACK" : "DETERMINISTIC"}
          </span>
        </div>

        <button
          type="button"
          onClick={onSeedReset}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
          Seed Reset
        </button>

        <button
          type="button"
          onClick={onExportDeck}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 transition cursor-pointer disabled:opacity-50"
        >
          <Presentation className="h-3.5 w-3.5" />
          Pitch (.pptx)
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 transition cursor-pointer disabled:opacity-50"
        >
          <FileText className="h-3.5 w-3.5" />
          Report (.pdf)
        </button>
      </div>
    </header>
  );
}
