import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { applyWhatIfDecision, runWhatIfSimulation } from "../../api";
import { fmtNum } from "../../i18n";
import type {
  ActionScenario,
  DashboardData,
  SimulationRequestPayload,
  SimulationResult,
} from "../../types";
import { SeamTrack } from "../shared/SeamTrack";
import { StatusPill } from "../shared/StatusPill";

interface FactoryViewProps {
  data: DashboardData;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onDecisionApplied: (fresh: DashboardData, orderId: string) => void;
  onOpenFloorTab: () => void;
}

const STATUS_UZ = {
  RED: "Xavfli",
  YELLOW: "Diqqat",
  GREEN: "Joyida",
} as const;

function baseSimPayload(orderId: string): SimulationRequestPayload {
  return {
    order_id: orderId,
    extra_overlock: 0,
    extra_raspashivka: 0,
    overtime_hours: 0,
    subcontract_qty: 0,
    resolve_blocker: false,
  };
}

export function FactoryView({
  data,
  selectedOrderId,
  onSelectOrder,
  onDecisionApplied,
  onOpenFloorTab,
}: FactoryViewProps): React.JSX.Element {
  const [onlyRisky, setOnlyRisky] = useState<boolean>(false);
  const [showMoreDetails, setShowMoreDetails] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<SimulationRequestPayload | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  const selectedOrder =
    data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0];

  const visibleOrders = onlyRisky
    ? data.orders.filter((o) => o.status !== "GREEN")
    : data.orders;

  const topAlert = data.balanceAlerts[0] ?? null;

  useEffect(() => {
    if (!selectedOrder) {
      return;
    }
    setActiveScenarioId(null);
    setSelectedPayload(null);
    let cancelled = false;
    setSimLoading(true);
    void runWhatIfSimulation(baseSimPayload(selectedOrder.id))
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

  async function handlePickScenario(sc: ActionScenario): Promise<void> {
    setActiveScenarioId(sc.scenarioId);
    setSelectedPayload(sc.recommendedParams);
    setSimLoading(true);
    try {
      const res = await runWhatIfSimulation(sc.recommendedParams);
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  }

  async function handleApply(): Promise<void> {
    if (!selectedOrder) {
      return;
    }
    const payload =
      selectedPayload ??
      simResult?.scenarios[0]?.recommendedParams ??
      baseSimPayload(selectedOrder.id);
    setApplying(true);
    try {
      const res = await applyWhatIfDecision(payload);
      setSimResult(res.simulation);
      onDecisionApplied(res.dashboard, selectedOrder.id);
    } finally {
      setApplying(false);
    }
  }

  const scenarios = simResult?.scenarios ?? data.aiTopScenarios;
  const missingStaffCount = data.skills.reduce((sum, s) => sum + s.deficitCount, 0);

  return (
    <div className="space-y-6">
      {/* 1. Three Headline Numbers */}
      <section className="surface-card rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-ip">
        <div className="p-5 sm:p-7">
          <div className="text-[13px] font-medium text-kulrang">Xavfli buyurtmalar</div>
          <div className="mt-2 text-[34px] leading-none font-semibold tracking-tight text-siyoh tabular-nums">
            {data.kpi.redCount}
            <span className="ml-1.5 text-sm font-normal text-kulrang">
              / {data.kpi.totalOrders} tadan
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <div className="text-[13px] font-medium text-kulrang">Jarima va brak xavfi</div>
          <div className="mt-2 text-[34px] leading-none font-semibold tracking-tight text-xavf tabular-nums">
            ${fmtNum(data.kpi.totalMoneyAtRiskUsd)}
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <div className="text-[13px] font-medium text-kulrang">Hisobda chiqmayotgan kiyim</div>
          <div className="mt-2 text-[34px] leading-none font-semibold tracking-tight text-diqqat tabular-nums">
            {data.kpi.totalPripiskaUnits}
            <span className="ml-1.5 text-sm font-normal text-kulrang">dona</span>
          </div>
        </div>
      </section>

      {/* 2. Priority Alert Strip */}
      {topAlert && (
        <section className="rounded-2xl bg-xavf-och border border-xavf-chegara px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertCircle className="h-5 w-5 text-xavf shrink-0 mt-0.5" />
            <p className="text-[14px] text-xavf leading-relaxed">{topAlert.messageUz}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOrder(topAlert.orderId)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo hover:bg-indigo-chuqur active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer shrink-0"
          >
            Hal qilish
          </button>
        </section>
      )}

      {/* 3. Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Order List with Compact Seam Track */}
        <section className="lg:col-span-6 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-6 py-3.5 border-b border-ip flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold tracking-tight text-siyoh">
              Buyurtmalar
            </h2>
            <div className="inline-flex rounded-xl bg-paxta-tiniq p-1 text-xs">
              <button
                type="button"
                onClick={() => setOnlyRisky(false)}
                className={`min-h-[36px] px-3 py-1 rounded-lg font-medium transition-colors duration-200 cursor-pointer ${
                  !onlyRisky
                    ? "bg-mato text-siyoh shadow-xs"
                    : "text-kulrang hover:text-siyoh"
                }`}
              >
                Hammasi ({data.orders.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyRisky(true)}
                className={`min-h-[36px] px-3 py-1 rounded-lg font-medium transition-colors duration-200 cursor-pointer ${
                  onlyRisky
                    ? "bg-mato text-siyoh shadow-xs"
                    : "text-kulrang hover:text-siyoh"
                }`}
              >
                Muammoli ({data.kpi.redCount + data.kpi.yellowCount})
              </button>
            </div>
          </div>

          <div className="divide-y divide-paxta-tiniq">
            {visibleOrders.map((order) => {
              const active = selectedOrder?.id === order.id;
              const delayLabel =
                order.projectedDelayDays > 0
                  ? `${order.projectedDelayDays} kun kechikyapti`
                  : "Vaqtida ketadi";
              const gapLabel =
                order.balanceDiscrepancyQty > 0
                  ? `, ${order.balanceDiscrepancyQty} ta farq`
                  : "";

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order.id)}
                  className={`w-full min-h-[56px] px-5 sm:px-6 py-3.5 text-left transition-colors duration-150 cursor-pointer space-y-2 ${
                    active
                      ? "bg-indigo-och/70 shadow-[inset_3px_0_0_var(--color-indigo)]"
                      : "hover:bg-paxta"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-semibold text-siyoh truncate">
                        {order.productName}
                      </div>
                      <div className="text-xs text-kulrang mt-0.5 tabular-nums truncate">
                        {order.lineId}, {delayLabel}
                        {gapLabel}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {order.moneyAtRiskUsd >= 50 && (
                        <span className="text-xs font-semibold text-siyoh tabular-nums">
                          ${fmtNum(order.moneyAtRiskUsd)}
                        </span>
                      )}
                      <StatusPill status={order.status} label={STATUS_UZ[order.status]} />
                    </div>
                  </div>

                  <SeamTrack order={order} variant="compact" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Order Decision Panel */}
        {selectedOrder && (
          <section
            key={selectedOrder.id}
            className="lg:col-span-6 surface-card rounded-2xl p-5 sm:p-7 space-y-5 animate-panel-swap"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-ip">
              <div className="min-w-0">
                <h2 className="text-[18px] font-semibold tracking-tight text-siyoh truncate">
                  {selectedOrder.productName}
                </h2>
                <p className="text-[13px] text-kulrang mt-1 truncate">
                  {selectedOrder.lineId}, {selectedOrder.clientName}
                </p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={STATUS_UZ[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* Current Situation + Full Stitched Seam */}
            <div className="rounded-xl bg-paxta border border-ip p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-medium text-kulrang">Hozirgi holat</div>
                <p className="text-[14px] text-siyoh leading-relaxed">
                  {selectedOrder.blockerReason || "Ish me'yorida ketmoqda, muammo yo'q."}
                </p>
              </div>
              <SeamTrack order={selectedOrder} variant="full" />
            </div>

            {/* 3 Simple 1-Click Solutions */}
            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-siyoh">Qanday hal qilamiz?</h3>
                  {simLoading && <Loader2 className="h-4 w-4 animate-spin text-indigo" />}
                </div>

                <div className="space-y-2.5">
                  {scenarios.map((sc) => {
                    const active = activeScenarioId === sc.scenarioId;
                    return (
                      <button
                        key={sc.scenarioId}
                        type="button"
                        onClick={() => void handlePickScenario(sc)}
                        className={`w-full min-h-[56px] rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer active:scale-[0.99] ${
                          active
                            ? "bg-indigo-och border-indigo shadow-xs"
                            : "bg-mato hover:bg-paxta border-ip"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[14px] font-semibold text-siyoh">
                            {sc.titleUz}
                          </span>
                          <span
                            className={`text-xs font-semibold shrink-0 tabular-nums ${
                              sc.netBenefitUsd >= 0 ? "text-joyida" : "text-diqqat"
                            }`}
                          >
                            {sc.netBenefitUsd >= 0
                              ? `+$${fmtNum(sc.netBenefitUsd)} foyda`
                              : `-$${fmtNum(Math.abs(sc.netBenefitUsd))}`}
                          </span>
                        </div>
                        <p className="text-[13px] text-kulrang mt-1.5 leading-relaxed">
                          {sc.descriptionUz}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {simResult && (
                  <div
                    key={simResult.aiDecisionSummaryUz}
                    className="rounded-xl bg-indigo-och/75 border border-indigo-chegara p-4 flex items-start gap-2.5 animate-panel-swap"
                  >
                    <Sparkles className="h-4 w-4 text-indigo shrink-0 mt-0.5" />
                    <p className="text-[13.5px] text-siyoh leading-relaxed">
                      {simResult.aiDecisionSummaryUz}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-indigo hover:bg-indigo-chuqur active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {applying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{applying ? "Saqlanmoqda..." : "Shu yechimni qo'llash"}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-joyida-och border border-joyida-chegara p-6 text-center space-y-2.5 animate-panel-swap">
                <div className="text-sm font-semibold text-joyida">
                  Bu buyurtma vaqtida ketadi
                </div>
                <p className="text-xs text-siyoh">
                  Boshqa xavfli buyurtmani tanlang yoki sexdan yangi hisobot yuboring.
                </p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="min-h-[44px] mt-1 inline-flex items-center px-4 py-2 rounded-xl bg-mato hover:bg-paxta border border-joyida-chegara text-xs font-semibold text-joyida transition-colors duration-150 cursor-pointer"
                >
                  Sexdan hisobot yuborish
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 4. Collapsible Details */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreDetails((v) => !v)}
          className="w-full min-h-[56px] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-paxta transition-colors duration-150 cursor-pointer"
        >
          <div className="min-w-0">
            <span className="text-sm font-semibold text-siyoh">
              Qo'shimcha: Oylik kassasi, xodimlar va hamkor sexlar
            </span>
            <span className="block sm:inline sm:ml-3 text-xs text-kulrang tabular-nums mt-0.5 sm:mt-0">
              {missingStaffCount > 0 ? `${missingStaffCount} ta xodim yetishmaydi, ` : ""}
              Oylik kuni: {data.kpi.peakCashGapUzsMln.toFixed(1)} mln so'm xavf,{" "}
              {data.subcontractors.length} ta hamkor sex
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-kulrang shrink-0 transition-transform duration-300 ${
              showMoreDetails ? "rotate-180" : ""
            }`}
          />
        </button>

        <div className="accordion-content" data-open={showMoreDetails}>
          <div className="accordion-inner">
            <div className="border-t border-ip p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-kulrang">Bugungi xodimlar</h3>
                <div className="space-y-2.5">
                  {data.skills.map((s) => (
                    <div
                      key={s.skillCode}
                      className="flex items-center justify-between text-sm py-1 border-b border-paxta-tiniq last:border-0"
                    >
                      <span className="text-siyoh">{s.skillLabelUz.split(" (")[0]}</span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          s.deficitCount > 0 ? "text-xavf" : "text-joyida"
                        }`}
                      >
                        {s.presentCount}/{s.requiredCount}
                        {s.deficitCount > 0 ? ` (-${s.deficitCount})` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-kulrang">Oylik kassasi (4 hafta)</h3>
                <div className="space-y-2.5">
                  {data.cashflow30d.map((w) => (
                    <div
                      key={w.weekLabel}
                      className="flex items-center justify-between text-xs py-1 border-b border-paxta-tiniq last:border-0"
                    >
                      <span className="text-siyoh">{w.weekLabel}</span>
                      {w.isCashGap ? (
                        <span className="font-semibold text-diqqat tabular-nums">
                          -{w.cashGapUzsMln.toFixed(1)} mln
                        </span>
                      ) : (
                        <span className="text-joyida tabular-nums">Yetarli</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-kulrang">Ishonchli hamkor sexlar</h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo">
                    <Lock className="h-3 w-3" /> Yopiq
                  </span>
                </div>
                <div className="space-y-2.5">
                  {data.subcontractors.map((p) => (
                    <div
                      key={p.partnerId}
                      className="text-xs py-1 border-b border-paxta-tiniq last:border-0"
                    >
                      <div className="font-semibold text-siyoh">{p.name.split(" (")[0]}</div>
                      <div className="text-kulrang mt-0.5 tabular-nums">
                        Bo'sh: +{p.freeDailyCapacityQty} dona/kun, ${p.costPerUnitUsd.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
