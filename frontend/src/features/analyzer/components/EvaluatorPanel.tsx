import React from "react";
import { Cpu, Radio, Zap } from "lucide-react";
import type { DomainCategory, EvaluationRecord, VerdictType } from "../types";

const CATEGORIES: { id: DomainCategory; label: string }[] = [
  { id: "architecture", label: "Architecture & Outbox" },
  { id: "security", label: "AppSec & Auth" },
  { id: "performance", label: "Latency & Indexing" },
  { id: "ai-pipeline", label: "AI Agent Resilience" },
];

export function verdictBadge(verdict: VerdictType): { label: string; classes: string } {
  switch (verdict) {
    case "PRODUCTION_READY":
      return {
        label: "PRODUCTION READY",
        classes: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      };
    case "HARDENING_RECOMMENDED":
      return {
        label: "HARDENING NEEDED",
        classes: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      };
    case "CRITICAL_RISK":
      return {
        label: "CRITICAL RISK",
        classes: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      };
  }
}

interface EvaluatorPanelProps {
  title: string;
  category: DomainCategory;
  payload: string;
  items: EvaluationRecord[];
  selectedId: number | null;
  busy: boolean;
  onTitleChange: (val: string) => void;
  onCategoryChange: (val: DomainCategory) => void;
  onPayloadChange: (val: string) => void;
  onRunSync: () => void;
  onRunStream: () => void;
  onSelect: (record: EvaluationRecord) => void;
}

export function EvaluatorPanel({
  title,
  category,
  payload,
  items,
  selectedId,
  busy,
  onTitleChange,
  onCategoryChange,
  onPayloadChange,
  onRunSync,
  onRunStream,
  onSelect,
}: EvaluatorPanelProps): React.JSX.Element {
  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    onRunStream();
  }

  return (
    <section className="lg:col-span-5 flex flex-col gap-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-emerald-400" />
            <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-300">
              Vertical Slice Evaluator
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-500">SSE + Fallback</span>
        </div>

        <div>
          <label htmlFor="scenario-title" className="block text-xs font-mono text-zinc-400 mb-1.5">
            SCENARIO TITLE
          </label>
          <input
            id="scenario-title"
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            required
            minLength={3}
            className="w-full rounded bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div>
          <span className="block text-xs font-mono text-zinc-400 mb-1.5">DOMAIN SLICE</span>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onCategoryChange(c.id)}
                className={`px-3 py-2 rounded text-xs font-mono text-left border transition cursor-pointer ${
                  category === c.id
                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="scenario-payload" className="block text-xs font-mono text-zinc-400 mb-1.5">
            ARCHITECTURE SPEC / TELEMETRY PAYLOAD
          </label>
          <textarea
            id="scenario-payload"
            rows={4}
            value={payload}
            onChange={(e) => onPayloadChange(e.target.value)}
            required
            minLength={10}
            className="w-full rounded bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-200 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="submit"
            disabled={busy}
            className="py-2.5 px-3 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono text-xs font-semibold tracking-wide transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Radio className="h-3.5 w-3.5" />
            {busy ? "STREAMING..." : "STREAM SLICE"}
          </button>
          <button
            type="button"
            onClick={onRunSync}
            disabled={busy}
            className="py-2.5 px-3 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-mono text-xs font-semibold tracking-wide transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            SYNC EVAL
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5 flex-1 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
          <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Persisted Ledger ({items.length})
          </h3>
          <span className="text-[11px] font-mono text-zinc-500">SQLite WAL</span>
        </div>
        <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
          {items.map((item) => {
            const badge = verdictBadge(item.verdict);
            const isSelected = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`w-full text-left p-3 rounded border transition cursor-pointer ${
                  isSelected
                    ? "bg-zinc-800/90 border-emerald-500/50"
                    : "bg-zinc-950/70 border-zinc-800/80 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-zinc-100 truncate">{item.title}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${badge.classes}`}>
                    {item.risk_score}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                  <span>{item.category}</span>
                  <span>
                    {item.source_mode} • {item.latency_ms}ms
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
