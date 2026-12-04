import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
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
    <div className="space-y-6">
      {/* 1. ONLY 3 Big, Plain Numbers — Understandable in 2 Seconds */}
      <section className="surface-card rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#ECECEF]">
        <div className="p-6">
          <div className="text-[13px] text-[#5A6070]">Xavfli buyurtmalar</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono text-[#111318] tabular-nums">
            {data.kpi.redCount}{" "}
            <span className="text-sm font-sans font-normal text-[#8A90A0]">
              / {data.kpi.totalOrders} tadan
            </span>
          </div>
        </div>

        <div className="p-6">
          <div className="text-[13px] text-[#5A6070]">Jarima va brak xavfi</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono text-[#B42318] tabular-nums">
            ${fmtNum(data.kpi.totalMoneyAtRiskUsd)}
          </div>
        </div>

        <div className="p-6">
          <div className="text-[13px] text-[#5A6070]">Hisobda chiqmayotgan kiyim</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono text-[#B54708] tabular-nums">
            {data.kpi.totalPripiskaUnits}{" "}
            <span className="text-sm font-sans font-normal text-[#8A90A0]">dona</span>
          </div>
        </div>
      </section>

      {/* 2. Single Calm Plain-Uzbek Alert (Only when a real issue exists) */}
      {topAlert && (
        <section className="rounded-2xl bg-[#FEF3F2] border border-[#FECDCA] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertCircle className="h-5 w-5 text-[#B42318] shrink-0 mt-0.5" />
            <p className="text-sm text-[#7A271A] leading-relaxed">{topAlert.messageUz}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOrder(topAlert.orderId)}
            className="px-4 py-2 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-medium transition cursor-pointer shrink-0"
          >
            Hal qilish
          </button>
        </section>
      )}

      {/* 3. Main Simple Split: Orders on Left, Simple 1-Click Fix on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Calm, Uncluttered Order List */}
        <section className="lg:col-span-6 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECECEF] flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#111318]">Buyurtmalar</h2>
            <div className="inline-flex rounded-lg bg-[#F4F5F7] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOnlyRisky(false)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  !onlyRisky ? "bg-white text-[#111318] shadow-2xs" : "text-[#5A6070]"
                }`}
              >
                Hammasi ({data.orders.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyRisky(true)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  onlyRisky ? "bg-white text-[#111318] shadow-2xs" : "text-[#5A6070]"
                }`}
              >
                Muammoli ({data.kpi.redCount + data.kpi.yellowCount})
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#F2F3F6]">
            {visibleOrders.map((order) => {
              const active = selectedOrder?.id === order.id;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order.id)}
                  className={`w-full px-5 py-4 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                    active ? "bg-[#EEF7F2]/75" : "hover:bg-[#FAFAFA]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111318] truncate">
                      {order.productName}
                    </div>
                    <div className="text-xs text-[#6B7280] mt-1 tabular-nums">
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
                      <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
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

        {/* Right: Simple Human Decision Card */}
        {selectedOrder && (
          <section className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#ECECEF]">
              <div>
                <h2 className="text-base font-semibold text-[#111318]">
                  {selectedOrder.productName}
                </h2>
                <p className="text-xs text-[#6B7280] mt-1">
                  {selectedOrder.lineId} · {selectedOrder.clientName}
                </p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={STATUS_UZ[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* Plain 1-line summary of what's happening */}
            <div className="rounded-xl bg-[#FAFAFA] border border-[#ECECEF] p-4 space-y-2">
              <div className="text-xs font-medium text-[#5A6070]">Hozirgi holat</div>
              <p className="text-sm text-[#111318] leading-relaxed">
                {selectedOrder.blockerReason || "Ish me'yorida ketmoqda, muammo yo'q."}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-[#6B7280] font-mono tabular-nums">
                <span>Tikildi: {fmtNum(selectedOrder.sewnQty)} ta</span>
                <span>OTK o'tdi: {fmtNum(selectedOrder.qcPassedQty)} ta</span>
                {selectedOrder.balanceDiscrepancyQty > 0 && (
                  <span className="text-[#B42318] font-semibold">
                    Farq: {selectedOrder.balanceDiscrepancyQty} ta
                  </span>
                )}
              </div>
            </div>

            {/* 3 Simple 1-Click Options (Zero Sliders!) */}
            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#111318]">Qanday hal qilamiz?</h3>
                  {simLoading && <Loader2 className="h-4 w-4 animate-spin text-[#0F5132]" />}
                </div>

                <div className="space-y-2">
                  {scenarios.map((sc) => {
                    const active = activeScenarioId === sc.scenarioId;
                    return (
                      <button
                        key={sc.scenarioId}
                        type="button"
                        onClick={() => void handlePickScenario(sc)}
                        className={`w-full rounded-xl border p-4 text-left transition cursor-pointer ${
                          active
                            ? "bg-[#EEF7F2] border-[#0F5132]"
                            : "bg-white hover:bg-[#FAFAFA] border-[#E8E8EC]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-medium text-[#111318]">{sc.titleUz}</span>
                          <span
                            className={`font-mono text-xs font-semibold shrink-0 tabular-nums ${
                              sc.netBenefitUsd >= 0 ? "text-[#0F5132]" : "text-[#B54708]"
                            }`}
                          >
                            {sc.netBenefitUsd >= 0
                              ? `+$${fmtNum(sc.netBenefitUsd)} foyda`
                              : `-$${fmtNum(Math.abs(sc.netBenefitUsd))}`}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
                          {sc.descriptionUz}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Plain AI Conclusion */}
                {simResult && (
                  <div className="rounded-xl bg-[#EEF7F2]/60 border border-[#CBEAD9] p-4 flex items-start gap-2.5">
                    <Sparkles className="h-4 w-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <p className="text-[13px] text-[#111318] leading-relaxed">
                      {simResult.aiDecisionSummaryUz}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="w-full py-3 px-4 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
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
              <div className="rounded-xl bg-[#EEF7F2] border border-[#CBEAD9] p-5 text-center space-y-2">
                <div className="text-sm font-semibold text-[#0F5132]">
                  Bu buyurtma vaqtida ketadi
                </div>
                <p className="text-xs text-[#2B6648]">
                  Boshqa xavfli buyurtmani tanlang yoki sexdan yangi hisobot yuboring.
                </p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="mt-1 inline-flex px-3.5 py-1.5 rounded-lg bg-white border border-[#CBEAD9] text-xs font-medium text-[#0F5132] cursor-pointer"
                >
                  Sexdan hisobot yuborish
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 4. Optional Details (Collapsed by Default — Zero Clutter!) */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreDetails((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAFAFA] transition cursor-pointer"
        >
          <div>
            <span className="text-sm font-semibold text-[#111318]">
              Qo'shimcha: Oylik kassasi, xodimlar va hamkor sexlar
            </span>
            <span className="block sm:inline sm:ml-3 text-xs text-[#8A90A0]">
              {missingStaffCount > 0
                ? `${missingStaffCount} ta xodim yetishmaydi · `
                : ""}
              Oylik kuni: {data.kpi.peakCashGapUzsMln.toFixed(1)} mln so'm xavf ·{" "}
              {data.subcontractors.length} ta hamkor sex
            </span>
          </div>
          {showMoreDetails ? (
            <ChevronUp className="h-4 w-4 text-[#8A90A0] shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#8A90A0] shrink-0" />
          )}
        </button>

        {showMoreDetails && (
          <div className="border-t border-[#ECECEF] p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Simple Staff Summary */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[#5A6070]">Bugungi xodimlar</h3>
              <div className="space-y-2.5">
                {data.skills.map((s) => (
                  <div
                    key={s.skillCode}
                    className="flex items-center justify-between text-sm py-1 border-b border-[#F2F3F6] last:border-0"
                  >
                    <span className="text-[#111318]">{s.skillLabelUz.split(" (")[0]}</span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        s.deficitCount > 0 ? "text-[#B42318]" : "text-[#0F5132]"
                      }`}
                    >
                      {s.presentCount}/{s.requiredCount}
                      {s.deficitCount > 0 ? ` (-${s.deficitCount})` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Simple Payroll Cashflow */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[#5A6070]">Oylik kassasi (4 hafta)</h3>
              <div className="space-y-2.5">
                {data.cashflow30d.map((w) => (
                  <div
                    key={w.weekLabel}
                    className="flex items-center justify-between text-xs py-1 border-b border-[#F2F3F6] last:border-0"
                  >
                    <span className="text-[#111318]">{w.weekLabel}</span>
                    {w.isCashGap ? (
                      <span className="font-mono font-semibold text-[#B54708] tabular-nums">
                        -{w.cashGapUzsMln.toFixed(1)} mln
                      </span>
                    ) : (
                      <span className="font-mono text-[#0F5132] tabular-nums">Yetarli</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Trusted Partner Workshops */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#5A6070]">Ishonchli hamkor sexlar</h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#0F5132]">
                  <Lock className="h-3 w-3" /> Yopiq
                </span>
              </div>
              <div className="space-y-2.5">
                {data.subcontractors.map((p) => (
                  <div
                    key={p.partnerId}
                    className="text-xs py-1 border-b border-[#F2F3F6] last:border-0"
                  >
                    <div className="font-medium text-[#111318]">{p.name.split(" (")[0]}</div>
                    <div className="text-[#8A90A0] mt-0.5">
                      Bo'sh: +{p.freeDailyCapacityQty} dona/kun · ${p.costPerUnitUsd.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
