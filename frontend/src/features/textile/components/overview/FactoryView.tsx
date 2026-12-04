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
    <div className="space-y-6 animate-view-enter">
      {/* 1. Three Calm, Generous Headline Numbers */}
      <section className="surface-card rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAE4]">
        <div className="p-6 sm:p-7 stagger-1">
          <div className="text-[13px] font-medium text-[#63625C]">Xavfli buyurtmalar</div>
          <div
            key={data.kpi.redCount}
            className="mt-2 text-[32px] leading-none font-semibold font-mono tracking-tight text-[#191918] tabular-nums animate-value-pop"
          >
            {data.kpi.redCount}
            <span className="ml-1.5 text-sm font-sans font-normal text-[#8F8E86]">
              / {data.kpi.totalOrders} tadan
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-7 stagger-2">
          <div className="text-[13px] font-medium text-[#63625C]">Jarima va brak xavfi</div>
          <div
            key={data.kpi.totalMoneyAtRiskUsd}
            className="mt-2 text-[32px] leading-none font-semibold font-mono tracking-tight text-[#B42318] tabular-nums animate-value-pop"
          >
            ${fmtNum(data.kpi.totalMoneyAtRiskUsd)}
          </div>
        </div>

        <div className="p-6 sm:p-7 stagger-3">
          <div className="text-[13px] font-medium text-[#63625C]">Hisobda chiqmayotgan kiyim</div>
          <div
            key={data.kpi.totalPripiskaUnits}
            className="mt-2 text-[32px] leading-none font-semibold font-mono tracking-tight text-[#B45309] tabular-nums animate-value-pop"
          >
            {data.kpi.totalPripiskaUnits}
            <span className="ml-1.5 text-sm font-sans font-normal text-[#8F8E86]">dona</span>
          </div>
        </div>
      </section>

      {/* 2. Calm Priority Alert Strip */}
      {topAlert && (
        <section className="rounded-2xl bg-[#FDF2F2] border border-[#F8D0CE] px-5 py-4 flex flex-wrap items-center justify-between gap-4 transition-all duration-300">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertCircle className="h-5 w-5 text-[#B42318] shrink-0 mt-0.5" />
            <p className="text-[14px] text-[#7A271A] leading-relaxed">{topAlert.messageUz}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOrder(topAlert.orderId)}
            className="px-4 py-2 rounded-xl bg-[#165B33] hover:bg-[#114828] active:scale-[0.98] text-white text-xs font-semibold transition-all duration-200 cursor-pointer shrink-0"
          >
            Hal qilish
          </button>
        </section>
      )}

      {/* 3. Main Serene Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Calm Order List */}
        <section className="lg:col-span-6 surface-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#ECEAE4] flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold tracking-tight text-[#191918]">
              Buyurtmalar
            </h2>
            <div className="inline-flex rounded-xl bg-[#F3F2EE] p-1 text-xs">
              <button
                type="button"
                onClick={() => setOnlyRisky(false)}
                className={`px-3 py-1 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                  !onlyRisky
                    ? "bg-white text-[#191918] shadow-xs"
                    : "text-[#63625C] hover:text-[#191918]"
                }`}
              >
                Hammasi ({data.orders.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyRisky(true)}
                className={`px-3 py-1 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                  onlyRisky
                    ? "bg-white text-[#191918] shadow-xs"
                    : "text-[#63625C] hover:text-[#191918]"
                }`}
              >
                Muammoli ({data.kpi.redCount + data.kpi.yellowCount})
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#F2F1EC]">
            {visibleOrders.map((order) => {
              const active = selectedOrder?.id === order.id;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order.id)}
                  className={`w-full px-6 py-4 text-left flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer active:scale-[0.995] ${
                    active
                      ? "bg-[#EEF6F1]/85 shadow-[inset_3px_0_0_#165B33]"
                      : "hover:bg-[#FAF9F6]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[#191918] truncate">
                      {order.productName}
                    </div>
                    <div className="text-xs text-[#63625C] mt-1 tabular-nums">
                      {order.lineId}
                      {" · "}
                      {order.projectedDelayDays > 0
                        ? `${order.projectedDelayDays} kun kechikyapti`
                        : "Vaqtida ketadi"}
                      {order.balanceDiscrepancyQty > 0
                        ? ` · ${order.balanceDiscrepancyQty} ta farq`
                        : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {order.moneyAtRiskUsd >= 50 && (
                      <span className="font-mono text-xs font-semibold text-[#191918] tabular-nums">
                        ${fmtNum(order.moneyAtRiskUsd)}
                      </span>
                    )}
                    <StatusPill status={order.status} label={STATUS_UZ[order.status]} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Animated Order Decision Panel */}
        {selectedOrder && (
          <section
            key={selectedOrder.id}
            className="lg:col-span-6 surface-card rounded-2xl p-6 sm:p-7 space-y-5 animate-panel-swap"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#ECEAE4]">
              <div>
                <h2 className="text-[18px] font-semibold tracking-tight text-[#191918]">
                  {selectedOrder.productName}
                </h2>
                <p className="text-[13px] text-[#63625C] mt-1">
                  {selectedOrder.lineId} · {selectedOrder.clientName}
                </p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={STATUS_UZ[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* Plain Current Situation */}
            <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE4] p-4 space-y-2">
              <div className="text-xs font-medium text-[#8F8E86]">Hozirgi holat</div>
              <p className="text-[14px] text-[#191918] leading-relaxed">
                {selectedOrder.blockerReason || "Ish me'yorida ketmoqda, muammo yo'q."}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-[#63625C] font-mono tabular-nums">
                <span>Tikildi: {fmtNum(selectedOrder.sewnQty)} ta</span>
                <span>OTK o'tdi: {fmtNum(selectedOrder.qcPassedQty)} ta</span>
                {selectedOrder.balanceDiscrepancyQty > 0 && (
                  <span className="text-[#B42318] font-semibold">
                    Farq: {selectedOrder.balanceDiscrepancyQty} ta
                  </span>
                )}
              </div>
            </div>

            {/* 3 Simple 1-Click Solutions */}
            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#191918]">Qanday hal qilamiz?</h3>
                  {simLoading && <Loader2 className="h-4 w-4 animate-spin text-[#165B33]" />}
                </div>

                <div className="space-y-2.5">
                  {scenarios.map((sc) => {
                    const active = activeScenarioId === sc.scenarioId;
                    return (
                      <button
                        key={sc.scenarioId}
                        type="button"
                        onClick={() => void handlePickScenario(sc)}
                        className={`w-full rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer hover:-translate-y-[1px] active:scale-[0.99] ${
                          active
                            ? "bg-[#EEF6F1] border-[#165B33] shadow-xs"
                            : "bg-white hover:bg-[#FAF9F6] border-[#E8E6E0]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[14px] font-semibold text-[#191918]">
                            {sc.titleUz}
                          </span>
                          <span
                            className={`font-mono text-xs font-semibold shrink-0 tabular-nums ${
                              sc.netBenefitUsd >= 0 ? "text-[#165B33]" : "text-[#B45309]"
                            }`}
                          >
                            {sc.netBenefitUsd >= 0
                              ? `+$${fmtNum(sc.netBenefitUsd)} foyda`
                              : `-$${fmtNum(Math.abs(sc.netBenefitUsd))}`}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#63625C] mt-1.5 leading-relaxed">
                          {sc.descriptionUz}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {simResult && (
                  <div
                    key={simResult.aiDecisionSummaryUz}
                    className="rounded-xl bg-[#EEF6F1]/75 border border-[#C9E3D3] p-4 flex items-start gap-2.5 animate-panel-swap"
                  >
                    <Sparkles className="h-4 w-4 text-[#165B33] shrink-0 mt-0.5" />
                    <p className="text-[13.5px] text-[#191918] leading-relaxed">
                      {simResult.aiDecisionSummaryUz}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#165B33] hover:bg-[#114828] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 shadow-xs cursor-pointer disabled:opacity-50"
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
              <div className="rounded-xl bg-[#EEF6F1] border border-[#C9E3D3] p-6 text-center space-y-2 animate-panel-swap">
                <div className="text-sm font-semibold text-[#165B33]">
                  Bu buyurtma vaqtida ketadi
                </div>
                <p className="text-xs text-[#2B6648]">
                  Boshqa xavfli buyurtmani tanlang yoki sexdan yangi hisobot yuboring.
                </p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="mt-1 inline-flex px-4 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#C9E3D3] text-xs font-semibold text-[#165B33] transition-all duration-200 active:scale-[0.98] cursor-pointer"
                >
                  Sexdan hisobot yuborish
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 4. Smooth Animated Collapsible Details */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreDetails((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition-colors duration-200 cursor-pointer"
        >
          <div>
            <span className="text-sm font-semibold text-[#191918]">
              Qo'shimcha: Oylik kassasi, xodimlar va hamkor sexlar
            </span>
            <span className="block sm:inline sm:ml-3 text-xs text-[#8F8E86]">
              {missingStaffCount > 0 ? `${missingStaffCount} ta xodim yetishmaydi · ` : ""}
              Oylik kuni: {data.kpi.peakCashGapUzsMln.toFixed(1)} mln so'm xavf ·{" "}
              {data.subcontractors.length} ta hamkor sex
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[#8F8E86] shrink-0 transition-transform duration-300 ${
              showMoreDetails ? "rotate-180" : ""
            }`}
          />
        </button>

        <div className="accordion-content" data-open={showMoreDetails}>
          <div className="accordion-inner">
            <div className="border-t border-[#ECEAE4] p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-[#63625C]">Bugungi xodimlar</h3>
                <div className="space-y-2.5">
                  {data.skills.map((s) => (
                    <div
                      key={s.skillCode}
                      className="flex items-center justify-between text-sm py-1 border-b border-[#F2F1EC] last:border-0"
                    >
                      <span className="text-[#191918]">{s.skillLabelUz.split(" (")[0]}</span>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          s.deficitCount > 0 ? "text-[#B42318]" : "text-[#165B33]"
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
                <h3 className="text-xs font-semibold text-[#63625C]">Oylik kassasi (4 hafta)</h3>
                <div className="space-y-2.5">
                  {data.cashflow30d.map((w) => (
                    <div
                      key={w.weekLabel}
                      className="flex items-center justify-between text-xs py-1 border-b border-[#F2F1EC] last:border-0"
                    >
                      <span className="text-[#191918]">{w.weekLabel}</span>
                      {w.isCashGap ? (
                        <span className="font-mono font-semibold text-[#B45309] tabular-nums">
                          -{w.cashGapUzsMln.toFixed(1)} mln
                        </span>
                      ) : (
                        <span className="font-mono text-[#165B33] tabular-nums">Yetarli</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#63625C]">Ishonchli hamkor sexlar</h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#165B33]">
                    <Lock className="h-3 w-3" /> Yopiq
                  </span>
                </div>
                <div className="space-y-2.5">
                  {data.subcontractors.map((p) => (
                    <div
                      key={p.partnerId}
                      className="text-xs py-1 border-b border-[#F2F1EC] last:border-0"
                    >
                      <div className="font-semibold text-[#191918]">{p.name.split(" (")[0]}</div>
                      <div className="text-[#8F8E86] mt-0.5">
                        Bo'sh: +{p.freeDailyCapacityQty} dona/kun · ${p.costPerUnitUsd.toFixed(2)}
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
