import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { applyWhatIfDecision, runWhatIfSimulation } from "../../api";
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type {
  ActionScenario,
  DashboardData,
  SimulationRequestPayload,
  SimulationResult,
  TrafficLight,
} from "../../types";
import { StatusPill } from "../shared/StatusPill";

interface OrdersPageProps {
  t: MinimalDictionary;
  data: DashboardData;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onDecisionApplied: (fresh: DashboardData, orderId: string) => void;
}

function defaultPayload(orderId: string): SimulationRequestPayload {
  return {
    order_id: orderId,
    extra_overlock: 0,
    extra_raspashivka: 0,
    overtime_hours: 0,
    subcontract_qty: 0,
    resolve_blocker: false,
  };
}

export function OrdersPage({
  t,
  data,
  selectedOrderId,
  onSelectOrder,
  onDecisionApplied,
}: OrdersPageProps): React.JSX.Element {
  const [filter, setFilter] = useState<"ALL" | TrafficLight>("ALL");
  const [customOpen, setCustomOpen] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [simPayload, setSimPayload] = useState<SimulationRequestPayload>(() =>
    defaultPayload(selectedOrderId || data.orders[0]?.id || "NMN-2401")
  );
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  const selectedOrder =
    data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0];

  const filteredOrders =
    filter === "ALL"
      ? data.orders
      : data.orders.filter((o) => o.status === filter);

  // Sync baseline simulation whenever the selected order changes
  useEffect(() => {
    if (!selectedOrder) {
      return;
    }
    const base = defaultPayload(selectedOrder.id);
    setSimPayload(base);
    setActiveScenarioId(null);
    let cancelled = false;
    setSimLoading(true);
    void runWhatIfSimulation(base)
      .then((res) => {
        if (!cancelled) {
          setSimResult(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSimResult(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSimLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedOrder?.id, selectedOrder?.status, selectedOrder?.balanceDiscrepancyQty]);

  async function triggerSimulate(
    nextPayload: SimulationRequestPayload,
    scenarioId: string | null
  ): Promise<void> {
    setSimPayload(nextPayload);
    setActiveScenarioId(scenarioId);
    setSimLoading(true);
    try {
      const res = await runWhatIfSimulation(nextPayload);
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  }

  async function handleApply(): Promise<void> {
    if (!selectedOrder) {
      return;
    }
    setApplying(true);
    try {
      const payloadToApply =
        activeScenarioId ||
        simPayload.extra_overlock > 0 ||
        simPayload.overtime_hours > 0 ||
        simPayload.subcontract_qty > 0 ||
        simPayload.resolve_blocker
          ? simPayload
          : simResult?.scenarios[0]?.recommendedParams ?? simPayload;
      const res = await applyWhatIfDecision(payloadToApply);
      setSimResult(res.simulation);
      onDecisionApplied(res.dashboard, selectedOrder.id);
    } finally {
      setApplying(false);
    }
  }

  const scenarios: ActionScenario[] = simResult?.scenarios ?? data.aiTopScenarios;
  const hasIntervention =
    simPayload.extra_overlock > 0 ||
    simPayload.extra_raspashivka > 0 ||
    simPayload.overtime_hours > 0 ||
    simPayload.subcontract_qty > 0 ||
    simPayload.resolve_blocker;

  const filterTabs: Array<{ id: "ALL" | TrafficLight; label: string; count: number }> = [
    { id: "ALL", label: t.orders.all, count: data.orders.length },
    { id: "RED", label: t.status.RED, count: data.kpi.redCount },
    { id: "YELLOW", label: t.status.YELLOW, count: data.kpi.yellowCount },
    { id: "GREEN", label: t.status.GREEN, count: data.kpi.greenCount },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Clean Filterable Orders Table */}
      <section className="xl:col-span-7 surface-card rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8E8EC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-[#111318] text-white"
                      : "text-[#5A6070] hover:bg-[#F4F5F7] hover:text-[#111318]"
                  }`}
                >
                  {tab.label}{" "}
                  <span className={`font-mono text-[11px] ${active ? "text-white/75" : "text-[#8A90A0]"}`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[#8A90A0] font-mono tabular-nums">
            ${fmtNum(data.kpi.totalMoneyAtRiskUsd)} xavf
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E8E8EC] bg-[#FAFAFA] text-[11px] font-medium text-[#8A90A0]">
                <th className="py-2.5 pl-5 pr-3">{t.orders.colOrder}</th>
                <th className="py-2.5 px-3">{t.orders.colStages}</th>
                <th className="py-2.5 px-3 text-right">{t.orders.colDelay}</th>
                <th className="py-2.5 px-3 text-right">{t.orders.colRisk}</th>
                <th className="py-2.5 pl-3 pr-5 text-right">{t.orders.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F4]">
              {filteredOrders.map((order) => {
                const selected = selectedOrder?.id === order.id;
                return (
                  <tr
                    key={order.id}
                    onClick={() => onSelectOrder(order.id)}
                    className={`transition cursor-pointer ${
                      selected ? "bg-[#EEF7F2]/65" : "hover:bg-[#FAFAFA]"
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#111318]">
                          {order.id}
                        </span>
                        <span className="text-[11px] text-[#8A90A0]">{order.lineId}</span>
                      </div>
                      <div className="text-[13px] font-medium text-[#111318] mt-0.5">
                        {order.productName}
                      </div>
                      {order.blockerReason && (
                        <div className="text-[11px] text-[#8A90A0] mt-0.5 line-clamp-1">
                          {order.blockerReason}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-mono text-xs text-[#5A6070] tabular-nums whitespace-nowrap">
                        {order.cutQty} → {order.sewnQty} → {order.qcPassedQty} → {order.packedQty}
                      </div>
                      {order.balanceDiscrepancyQty > 0 && (
                        <div className="text-[11px] font-medium text-[#B42318] mt-0.5">
                          {order.balanceDiscrepancyQty} {t.pcs} hisob farqi
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {order.projectedDelayDays > 0 ? (
                        <span className="font-semibold text-[#B42318]">
                          +{order.projectedDelayDays} {t.days}
                        </span>
                      ) : (
                        <span className="text-[#0F5132]">{t.onTime}</span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#111318] tabular-nums whitespace-nowrap">
                      ${fmtNum(order.moneyAtRiskUsd)}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <StatusPill status={order.status} label={t.status[order.status]} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right: Refined Live Decision Panel (100% Real Backend Simulate + Apply) */}
      {selectedOrder && (
        <section className="xl:col-span-5 surface-card rounded-xl p-5 sm:p-6 space-y-5">
          {/* Selected Order Header + 4-Stage Visual Funnel */}
          <div className="space-y-3 pb-4 border-b border-[#E8E8EC]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0F5132] bg-[#EEF7F2] px-2 py-0.5 rounded">
                    {selectedOrder.id}
                  </span>
                  <span className="text-xs text-[#8A90A0]">
                    {selectedOrder.lineId} · {selectedOrder.smvMinutes} daq/dona
                  </span>
                </div>
                <h2 className="text-base font-semibold text-[#111318] mt-1.5">
                  {selectedOrder.productName}
                </h2>
                <p className="text-xs text-[#5A6070] mt-0.5">{selectedOrder.clientName}</p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={t.status[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* 4-Stage Visual Progress */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {[
                { label: t.orders.stageCut, val: selectedOrder.cutQty, warn: false },
                { label: t.orders.stageSew, val: selectedOrder.sewnQty, warn: false },
                {
                  label: t.orders.stageQc,
                  val: selectedOrder.qcPassedQty,
                  warn: selectedOrder.balanceDiscrepancyQty >= 20,
                },
                {
                  label: t.orders.stagePack,
                  val: selectedOrder.packedQty,
                  warn: selectedOrder.qcPassedQty - selectedOrder.packedQty >= 350,
                },
              ].map((st) => {
                const pct = Math.min(100, Math.round((st.val / Math.max(1, selectedOrder.totalQty)) * 100));
                return (
                  <div
                    key={st.label}
                    className={`rounded-lg p-2 border ${
                      st.warn
                        ? "bg-[#FEF3F2] border-[#FECDCA]"
                        : "bg-[#FAFAFA] border-[#E8E8EC]"
                    }`}
                  >
                    <div className="text-[11px] text-[#5A6070]">{st.label}</div>
                    <div className="font-mono text-xs font-semibold text-[#111318] mt-0.5 tabular-nums">
                      {fmtNum(st.val)}
                    </div>
                    <div className="h-1 mt-1.5 rounded-full bg-[#E8E8EC] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${st.warn ? "bg-[#B42318]" : "bg-[#0F5132]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Clean 1-Click Costed Solutions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#111318]">{t.orders.scenariosLabel}</h3>
              {simLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F5132]" />}
            </div>

            <div className="space-y-2">
              {scenarios.map((sc) => {
                const active = activeScenarioId === sc.scenarioId;
                return (
                  <button
                    key={sc.scenarioId}
                    type="button"
                    onClick={() => void triggerSimulate(sc.recommendedParams, sc.scenarioId)}
                    className={`w-full rounded-lg border p-3.5 text-left transition cursor-pointer ${
                      active
                        ? "bg-[#EEF7F2] border-[#0F5132]"
                        : "bg-white hover:bg-[#FAFAFA] border-[#E8E8EC]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#111318] leading-snug">
                        {sc.titleUz}
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold shrink-0 tabular-nums ${
                          sc.netBenefitUsd >= 0 ? "text-[#0F5132]" : "text-[#B54708]"
                        }`}
                      >
                        {sc.netBenefitUsd >= 0 ? "+" : "-"}${fmtNum(Math.abs(sc.netBenefitUsd))}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A6070] mt-1 leading-relaxed">{sc.descriptionUz}</p>
                    <div className="flex items-center gap-4 mt-2 text-[11px] font-mono text-[#8A90A0] tabular-nums">
                      <span>
                        {t.orders.costWord}: ${fmtNum(sc.extraCostUsd)}
                      </span>
                      <span>
                        {t.orders.savedWord}: ${fmtNum(sc.penaltySavedUsd)}
                      </span>
                      <span>-{sc.daysRecovered} {t.days}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Before -> After Summary + AI Plain Uzbek Summary */}
          {simResult && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-[#FAFAFA] border border-[#E8E8EC] p-2.5">
                  <div className="text-[11px] text-[#8A90A0]">{t.orders.beforeAfterDelay}</div>
                  <div className="font-mono text-xs font-semibold text-[#111318] mt-1 tabular-nums">
                    {simResult.beforeDelayDays} → {simResult.afterDelayDays} {t.days}
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAFAFA] border border-[#E8E8EC] p-2.5">
                  <div className="text-[11px] text-[#8A90A0]">{t.orders.beforeAfterRisk}</div>
                  <div className="font-mono text-xs font-semibold text-[#111318] mt-1 tabular-nums">
                    ${fmtNum(simResult.beforeMoneyAtRiskUsd)} → ${fmtNum(simResult.afterMoneyAtRiskUsd)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#EEF7F2] border border-[#CBEAD9] p-2.5">
                  <div className="text-[11px] text-[#0F5132]">{t.orders.netProfitLabel}</div>
                  <div className="font-mono text-xs font-semibold text-[#0F5132] mt-1 tabular-nums">
                    {simResult.netBenefitUsd >= 0 ? "+" : "-"}${fmtNum(Math.abs(simResult.netBenefitUsd))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#FAFAFA] border border-[#E8E8EC] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0F5132]" />
                  <span>{t.orders.aiAdviceLabel}</span>
                </div>
                <p className="text-[13px] text-[#374151] mt-1.5 leading-relaxed">
                  {simResult.aiDecisionSummaryUz}
                </p>
              </div>
            </div>
          )}

          {/* Primary Apply Action + Collapsible Custom Sliders */}
          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={applying || selectedOrder.status === "GREEN"}
              onClick={() => void handleApply()}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {applying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>
                {applying
                  ? t.orders.applyingBtn
                  : hasIntervention
                    ? t.orders.applyBtn
                    : `${t.orders.applyBtn} (eng foydali yo'l)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCustomOpen((o) => !o)}
              className="w-full flex items-center justify-between text-xs font-medium text-[#5A6070] hover:text-[#111318] py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{t.orders.customToggle}</span>
              </span>
              {customOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {customOpen && (
              <div className="space-y-3.5 pt-2 border-t border-[#E8E8EC]">
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5A6070]">{t.orders.sliderOverlock}</span>
                    <span className="font-mono font-semibold text-[#111318]">
                      +{simPayload.extra_overlock}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={1}
                    value={simPayload.extra_overlock}
                    onChange={(e) =>
                      void triggerSimulate(
                        { ...simPayload, extra_overlock: Number(e.target.value) },
                        null
                      )
                    }
                    className="w-full minimal-range"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5A6070]">{t.orders.sliderOvertime}</span>
                    <span className="font-mono font-semibold text-[#111318]">
                      +{simPayload.overtime_hours} soat
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={0.5}
                    value={simPayload.overtime_hours}
                    onChange={(e) =>
                      void triggerSimulate(
                        { ...simPayload, overtime_hours: Number(e.target.value) },
                        null
                      )
                    }
                    className="w-full minimal-range"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5A6070]">{t.orders.sliderSubcontract}</span>
                    <span className="font-mono font-semibold text-[#111318]">
                      {simPayload.subcontract_qty} {t.pcs}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={100}
                    value={simPayload.subcontract_qty}
                    onChange={(e) =>
                      void triggerSimulate(
                        { ...simPayload, subcontract_qty: Number(e.target.value) },
                        null
                      )
                    }
                    className="w-full minimal-range"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs text-[#5A6070] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simPayload.resolve_blocker}
                    onChange={(e) =>
                      void triggerSimulate(
                        { ...simPayload, resolve_blocker: e.target.checked },
                        null
                      )
                    }
                    className="rounded border-[#D0D5DD] accent-[#0F5132]"
                  />
                  <span>{t.orders.toggleBlocker}</span>
                </label>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
