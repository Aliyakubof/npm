import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, Radio, ShieldAlert } from "lucide-react";
import type { InspectorState } from "../types";
import { verdictBadge } from "./EvaluatorPanel";

interface InspectorPanelProps {
  state: InspectorState;
}

export function InspectorPanel({ state }: InspectorPanelProps): React.JSX.Element {
  if (state.kind === "loading") {
    return (
      <section className="lg:col-span-7 rounded-lg border border-zinc-800 bg-zinc-900/40 p-6 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-mono text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Loading vertical slice ledger...
        </div>
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section className="lg:col-span-7 rounded-lg border border-rose-500/40 bg-rose-500/5 p-6 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-mono text-rose-300">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{state.message}</span>
        </div>
      </section>
    );
  }

  if (state.kind === "streaming") {
    return (
      <section className="lg:col-span-7 rounded-lg border border-emerald-500/40 bg-zinc-900/50 p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
            <Radio className="h-4 w-4 animate-pulse" />
            STREAMING TELEMETRY ({state.mode})
          </div>
          <span className="text-[11px] font-mono text-zinc-500">SSE LIVE</span>
        </div>
        <pre className="flex-1 p-4 rounded bg-zinc-950 border border-zinc-800 text-xs font-mono text-emerald-200 whitespace-pre-wrap">
          {state.buffer || "Awaiting initial stream token..."}
        </pre>
      </section>
    );
  }

  const record = state.record;
  const badge = verdictBadge(record.verdict);
  const isFallback = state.kind === "fallback";

  return (
    <section className="lg:col-span-7 rounded-lg border border-zinc-800 bg-zinc-900/40 p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 mb-1">
            <span>RECORD #{record.id}</span>
            <span>•</span>
            <span className="uppercase text-emerald-400">{record.category}</span>
            <span>•</span>
            <span>{record.created_at}</span>
          </div>
          <h2 className="text-lg font-semibold text-zinc-100">{record.title}</h2>
        </div>
        <div className="flex items-center gap-2">
          {isFallback && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">
              <ShieldAlert className="h-3.5 w-3.5" />
              FALLBACK MODE
            </span>
          )}
          <span className={`text-xs font-mono px-2.5 py-1 rounded border ${badge.classes}`}>
            {badge.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded bg-zinc-950 border border-zinc-800">
          <div className="text-[11px] font-mono text-zinc-500">RISK SCORE</div>
          <div className="text-2xl font-mono font-bold text-zinc-100 mt-1">
            {record.risk_score}
            <span className="text-xs text-zinc-500 font-normal"> / 100</span>
          </div>
        </div>
        <div className="p-4 rounded bg-zinc-950 border border-zinc-800">
          <div className="text-[11px] font-mono text-zinc-500">EXECUTION LATENCY</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
            {record.latency_ms}
            <span className="text-xs text-zinc-500 font-normal"> ms</span>
          </div>
        </div>
        <div className="p-4 rounded bg-zinc-950 border border-zinc-800">
          <div className="text-[11px] font-mono text-zinc-500">RESOLUTION ENGINE</div>
          <div className="text-sm font-mono font-semibold text-sky-300 mt-2 truncate">
            {record.source_mode}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
          Inspected Specification Payload
        </h3>
        <pre className="p-3.5 rounded bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-300 whitespace-pre-wrap">
          {record.payload}
        </pre>
      </div>

      <div>
        <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
          Diagnostic Summary
        </h3>
        <p className="text-sm text-zinc-200 bg-zinc-950/60 border border-zinc-800 rounded p-3.5">
          {record.summary}
        </p>
      </div>

      <div>
        <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2.5">
          Recommended Engineering Actions
        </h3>
        <ul className="flex flex-col gap-2">
          {record.recommendations.map((rec, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 p-3 rounded bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
