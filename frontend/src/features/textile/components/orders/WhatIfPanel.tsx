import React from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { WHAT_IF_SCENARIOS } from "../../data/simulator";
import { formatInteger, resolveText, type UiDictionary } from "../../i18n";
import type {
  LanguageCode,
  SimulationOutcome,
  SimulationParams,
  TextileOrder,
  WhatIfPresetScenario,
} from "../../types";
import { StatusBadge } from "../shared/StatusBadge";

interface WhatIfPanelProps {
  lang: LanguageCode;
  t: UiDictionary;
  orders: TextileOrder[];
  order: TextileOrder;
  params: SimulationParams;
  outcome: SimulationOutcome;
  onChangeParams: (next: SimulationParams) => void;
  onResetWhatIf: () => void;
}

function resolveScenarioOrder(
  orders: TextileOrder[],
  scenario: WhatIfPresetScenario
): TextileOrder {
  if (scenario.kind === "stress") {
    return orders.find((o) => o.status === "GREEN") ?? orders[0];
  }
  const redOrders = orders.filter((o) => o.status === "RED");
  if (scenario.id === "rescue-subcontract" && redOrders[1]) {
    return redOrders[1];
  }
  return redOrders[0] ?? orders[0];
}

export function WhatIfPanel({
  lang,
  t,
  orders,
  order,
  params,
  outcome,
  onChangeParams,
  onResetWhatIf,
}: WhatIfPanelProps): React.JSX.Element {
  function handleScenarioClick(
    scenario: WhatIfPresetScenario,
    resolvedOrderId: string
  ): void {
    if (params.activeScenarioId === scenario.id) {
      onResetWhatIf();
      return;
    }
    onChangeParams({
      orderId: resolvedOrderId,
      activeScenarioId: scenario.id,
      ...scenario.params,
    });
  }

  return (
    <div className="enterprise-card rounded-xl p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {order.code}
            </span>
            <h2 className="text-sm font-bold text-slate-900">{t.orders.whatIfTitle}</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">{t.orders.whatIfSubtitle}</p>
        </div>

        {outcome.isModified && (
          <button
            type="button"
            onClick={onResetWhatIf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#ECFDF5] border border-[#E2E8F0] hover:border-[#A7F3D0] text-xs font-semibold text-slate-700 hover:text-[#065F46] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{t.orders.resetWhatIf}</span>
          </button>
        )}
      </div>

      {/* Scenario Toggles */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">{t.orders.scenariosTitle}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {WHAT_IF_SCENARIOS.map((sc) => {
            const active = params.activeScenarioId === sc.id;
            const isStress = sc.kind === "stress";
            const target = resolveScenarioOrder(orders, sc);
            return (
              <button
                key={sc.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleScenarioClick(sc, target.id)}
                className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                  active
                    ? isStress
                      ? "bg-[#FEF3C7]/70 border-[#F59E0B] ring-1 ring-[#F59E0B]"
                      : "bg-[#ECFDF5] border-[#10B981] ring-1 ring-[#10B981]"
                    : "bg-[#F8FAFC] hover:bg-white border-[#E2E8F0] hover:border-[#10B981]"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      isStress
                        ? "bg-[#FEE2E2] text-[#991B1B]"
                        : "bg-[#D1FAE5] text-[#065F46]"
                    }`}
                  >
                    {isStress ? t.orders.stressBadge : t.orders.rescueBadge}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-slate-500">
                    {target.code}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900 leading-snug">
                  {resolveText(sc.title, lang)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-3 pt-1">
        <label htmlFor="sim-absent" className="block space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">{t.orders.absentLabel}</span>
            <span className="font-mono font-bold text-[#991B1B] tabular-nums">
              -{params.absentWorkers}
            </span>
          </div>
          <input
            id="sim-absent"
            name="absent_workers"
            type="range"
            min={0}
            max={6}
            step={1}
            value={params.absentWorkers}
            onChange={(e) =>
              onChangeParams({
                ...params,
                activeScenarioId: null,
                absentWorkers: Number(e.target.value),
              })
            }
            className="w-full accent-[#10B981] cursor-pointer"
          />
        </label>

        <label htmlFor="sim-volume" className="block space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">{t.orders.volumeLabel}</span>
            <span className="font-mono font-bold text-[#92400E] tabular-nums">
              +{params.volumeDeltaPct}%
            </span>
          </div>
          <input
            id="sim-volume"
            name="volume_delta_pct"
            type="range"
            min={0}
            max={50}
            step={10}
            value={params.volumeDeltaPct}
            onChange={(e) =>
              onChangeParams({
                ...params,
                activeScenarioId: null,
                volumeDeltaPct: Number(e.target.value),
              })
            }
            className="w-full accent-[#10B981] cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label htmlFor="sim-overlock" className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700">{t.orders.overlockLabel}</span>
              <span className="font-mono font-bold text-[#059669] tabular-nums">
                +{params.extraOverlock}
              </span>
            </div>
            <input
              id="sim-overlock"
              name="extra_overlock"
              type="range"
              min={0}
              max={4}
              step={1}
              value={params.extraOverlock}
              onChange={(e) =>
                onChangeParams({
                  ...params,
                  activeScenarioId: null,
                  extraOverlock: Number(e.target.value),
                })
              }
              className="w-full accent-[#10B981] cursor-pointer"
            />
          </label>

          <label htmlFor="sim-overtime" className="block space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700">{t.orders.overtimeLabel}</span>
              <span className="font-mono font-bold text-[#059669] tabular-nums">
                +{params.overtimeHours}h
              </span>
            </div>
            <input
              id="sim-overtime"
              name="overtime_hours"
              type="range"
              min={0}
              max={6}
              step={1}
              value={params.overtimeHours}
              onChange={(e) =>
                onChangeParams({
                  ...params,
                  activeScenarioId: null,
                  overtimeHours: Number(e.target.value),
                })
              }
              className="w-full accent-[#10B981] cursor-pointer"
            />
          </label>
        </div>

        <label htmlFor="sim-subcontract" className="block space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">{t.orders.subcontractLabel}</span>
            <span className="font-mono font-bold text-[#059669] tabular-nums">
              {params.subcontractQty} {t.pcsSuffix}
            </span>
          </div>
          <input
            id="sim-subcontract"
            name="subcontract_qty"
            type="range"
            min={0}
            max={500}
            step={50}
            value={params.subcontractQty}
            onChange={(e) =>
              onChangeParams({
                ...params,
                activeScenarioId: null,
                subcontractQty: Number(e.target.value),
              })
            }
            className="w-full accent-[#10B981] cursor-pointer"
          />
        </label>
      </div>

      {/* Live Before -> After Metrics */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
          <div className="text-[11px] text-slate-500 font-medium">{t.orders.delayBeforeAfter}</div>
          <div className="text-xs font-mono font-bold text-slate-900 mt-1 tabular-nums">
            {outcome.baselineDelayDays}d → {outcome.simulatedDelayDays}d
          </div>
        </div>
        <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
          <div className="text-[11px] text-slate-500 font-medium">{t.orders.riskBeforeAfter}</div>
          <div className="text-xs font-mono font-bold text-slate-900 mt-1 tabular-nums">
            ${formatInteger(outcome.baselineRiskUsd)} → ${formatInteger(outcome.simulatedRiskUsd)}
          </div>
        </div>
        <div className="rounded-lg bg-[#ECFDF5] border border-[#D1FAE5] p-2.5">
          <div className="text-[11px] text-[#065F46] font-medium">{t.orders.savedLabel}</div>
          <div className="text-xs font-mono font-bold text-[#065F46] mt-1 tabular-nums">
            ${formatInteger(outcome.penaltySavedUsd)}
          </div>
        </div>
      </div>

      {/* AI Recommendation Block */}
      <div
        className={`rounded-xl border p-4 space-y-2 ${
          outcome.simulatedStatus === "GREEN"
            ? "bg-[#ECFDF5] border-[#A7F3D0]"
            : "bg-[#FEF3C7]/60 border-[#FDE68A]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{t.orders.aiBlockTitle}</span>
          </span>
          <StatusBadge
            status={outcome.simulatedStatus}
            label={t.trafficLabels[outcome.simulatedStatus]}
          />
        </div>
        <p className="text-xs font-semibold text-slate-800 leading-relaxed">
          {resolveText(outcome.recommendation, lang)}
        </p>
        <p className="text-xs font-medium text-slate-700 pt-1 border-t border-slate-900/10 leading-relaxed">
          {resolveText(outcome.transferPlan, lang)}
        </p>
      </div>
    </div>
  );
}
