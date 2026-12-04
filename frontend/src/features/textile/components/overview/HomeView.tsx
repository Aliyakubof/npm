import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { applyWhatIfDecision, runWhatIfSimulation } from "../../api";
import { fmtNum } from "../../i18n";
import type {
  ActionScenario,
  DashboardData,
  SimulationRequestPayload,
  SimulationResult,
  ToastNotice,
} from "../../types";
import { AnimatedNumber } from "../shared/AnimatedNumber";
import { SeamTrack } from "../shared/SeamTrack";
import { StatusPill } from "../shared/StatusPill";

interface HomeViewProps {
  data: DashboardData;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onDecisionApplied: (fresh: DashboardData, orderId: string) => void;
  onOpenFloorTab: () => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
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

export function HomeView({
  data,
  selectedOrderId,
  onSelectOrder,
  onDecisionApplied,
  onOpenFloorTab,
  onNotice,
}: HomeViewProps): React.JSX.Element {
  const [onlyRisky, setOnlyRisky] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<SimulationRequestPayload | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [flashSuccess, setFlashSuccess] = useState<boolean>(false);

  const panelRef = useRef<HTMLElement>(null);
  const simSeqRef = useRef<number>(0);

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
    const seq = ++simSeqRef.current;
    let cancelled = false;

    if (selectedOrder.status === "GREEN") {
      setActiveScenarioId(null);
      setSelectedPayload(null);
      setSimResult(null);
      setSimLoading(false);
      return;
    }

    const preloadedTop =
      data.aiTopScenarios[0]?.recommendedParams.order_id === selectedOrder.id
        ? data.aiTopScenarios[0]
        : null;

    setSimLoading(true);

    async function loadTopOption(): Promise<void> {
      try {
        if (preloadedTop) {
          setActiveScenarioId(preloadedTop.scenarioId);
          setSelectedPayload(preloadedTop.recommendedParams);
          const res = await runWhatIfSimulation(preloadedTop.recommendedParams);
          if (!cancelled && simSeqRef.current === seq) {
            setSimResult(res);
          }
          return;
        }

        const baseRes = await runWhatIfSimulation(baseSimPayload(selectedOrder.id));
        if (cancelled || simSeqRef.current !== seq) {
          return;
        }
        const top = baseRes.scenarios[0];
        if (!top) {
          setActiveScenarioId(null);
          setSelectedPayload(null);
          setSimResult(baseRes);
          return;
        }
        setActiveScenarioId(top.scenarioId);
        setSelectedPayload(top.recommendedParams);
        const topRes = await runWhatIfSimulation(top.recommendedParams);
        if (!cancelled && simSeqRef.current === seq) {
          setSimResult(topRes);
        }
      } catch {
        if (!cancelled && simSeqRef.current === seq) {
          setSimResult(null);
        }
      } finally {
        if (!cancelled && simSeqRef.current === seq) {
          setSimLoading(false);
        }
      }
    }

    void loadTopOption();
    return () => {
      cancelled = true;
    };
  }, [
    selectedOrder?.id,
    selectedOrder?.status,
    selectedOrder?.balanceDiscrepancyQty,
    data.aiTopScenarios,
  ]);

  async function handlePickScenario(sc: ActionScenario): Promise<void> {
    const seq = ++simSeqRef.current;
    setActiveScenarioId(sc.scenarioId);
    setSelectedPayload(sc.recommendedParams);
    setSimLoading(true);
    try {
      const res = await runWhatIfSimulation(sc.recommendedParams);
      if (simSeqRef.current === seq) {
        setSimResult(res);
      }
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : "Yechimni hisoblab bo'lmadi, qayta urining"
      );
    } finally {
      if (simSeqRef.current === seq) {
        setSimLoading(false);
      }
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
      setFlashSuccess(true);
      window.setTimeout(() => setFlashSuccess(false), 900);
      onDecisionApplied(res.dashboard, selectedOrder.id);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : "Qarorni saqlab bo'lmadi, qayta urining"
      );
    } finally {
      setApplying(false);
    }
  }

  function handleFocusAlertOrder(orderId: string): void {
    onSelectOrder(orderId);
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  const scenarios =
    simResult?.scenarios ??
    (data.aiTopScenarios[0]?.recommendedParams.order_id === selectedOrder?.id
      ? data.aiTopScenarios
      : []);

  return (
    <div className="space-y-6">
      {/* 1. Only 3 Crystal-Clear Bright KPI Numbers */}
      <section
        aria-label="Asosiy raqamlar"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <article className="bright-card bright-card-hover rounded-2xl p-5 sm:p-6 stagger-1 border-t-4 border-t-xavf flex items-start justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-kulrang">Xavfli buyurtmalar</div>
            <div className="mt-2 text-[34px] leading-none font-bold tracking-tight text-siyoh tabular-nums">
              <AnimatedNumber value={data.kpi.redCount} />
              <span className="ml-1.5 text-sm font-medium text-kulrang">
                / {data.kpi.totalOrders} ta
              </span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="h-10 w-10 rounded-xl bg-xavf-och text-xavf border border-xavf-chegara flex items-center justify-center shrink-0"
          >
            <ShieldAlert className="h-5 w-5" />
          </span>
        </article>

        <article className="bright-card bright-card-hover rounded-2xl p-5 sm:p-6 stagger-2 border-t-4 border-t-brend flex items-start justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-kulrang">Jarima va brak xavfi</div>
            <div className="mt-2 text-[34px] leading-none font-bold tracking-tight text-brend tabular-nums">
              $<AnimatedNumber value={data.kpi.totalMoneyAtRiskUsd} />
            </div>
          </div>
          <span
            aria-hidden="true"
            className="h-10 w-10 rounded-xl bg-brend-och text-brend border border-brend-chegara flex items-center justify-center shrink-0"
          >
            <Wallet className="h-5 w-5" />
          </span>
        </article>

        <article className="bright-card bright-card-hover rounded-2xl p-5 sm:p-6 stagger-3 border-t-4 border-t-diqqat flex items-start justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-kulrang">
              Hisobda chiqmayotgan kiyim
            </div>
            <div className="mt-2 text-[34px] leading-none font-bold tracking-tight text-diqqat tabular-nums">
              <AnimatedNumber value={data.kpi.totalPripiskaUnits} />
              <span className="ml-1.5 text-sm font-medium text-kulrang">dona</span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="h-10 w-10 rounded-xl bg-diqqat-och text-diqqat border border-diqqat-chegara flex items-center justify-center shrink-0"
          >
            <AlertTriangle className="h-5 w-5" />
          </span>
        </article>
      </section>

      {/* 2. Single Urgent Alert Strip */}
      {topAlert && (
        <section className="rounded-2xl bg-gradient-to-r from-xavf-och via-mato to-diqqat-och border border-xavf-chegara px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xs animate-card-rise">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="mt-1.5 h-2.5 w-2.5 rounded-full bg-xavf animate-risk-dot shrink-0"
            />
            <p className="text-[14.5px] font-medium text-siyoh leading-relaxed">
              {topAlert.messageUz}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleFocusAlertOrder(topAlert.orderId)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-brend to-brend-indigo hover:from-brend-chuqur hover:to-brend active:scale-[0.98] text-white text-xs sm:text-sm font-bold transition-[background-color,transform] duration-150 cursor-pointer shrink-0 shadow-xs"
          >
            Hal qilish
          </button>
        </section>
      )}

      {/* 3. One-Screen Control Board: Left Order List + Right 1-Click Fix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Simple Orders List */}
        <section className="lg:col-span-5 bright-card rounded-2xl overflow-hidden animate-card-rise">
          <div className="px-5 py-3.5 border-b border-ip bg-gradient-to-r from-brend-och/60 to-mato flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-siyoh">Buyurtmalar</h2>
            <div className="inline-flex rounded-xl bg-osmon-chuqur p-1 text-xs">
              <button
                type="button"
                aria-pressed={!onlyRisky}
                onClick={() => setOnlyRisky(false)}
                className={`min-h-[38px] px-3 py-1 rounded-lg font-semibold transition-colors duration-150 cursor-pointer ${
                  !onlyRisky
                    ? "bg-mato text-brend shadow-xs"
                    : "text-kulrang hover:text-siyoh"
                }`}
              >
                Hammasi ({data.orders.length})
              </button>
              <button
                type="button"
                aria-pressed={onlyRisky}
                onClick={() => setOnlyRisky(true)}
                className={`min-h-[38px] px-3 py-1 rounded-lg font-semibold transition-colors duration-150 cursor-pointer ${
                  onlyRisky
                    ? "bg-mato text-brend shadow-xs"
                    : "text-kulrang hover:text-siyoh"
                }`}
              >
                Muammoli ({data.kpi.redCount + data.kpi.yellowCount})
              </button>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-kulrang">
                Hamma buyurtmalar joyida, muammoli buyurtma qolmadi.
              </p>
              <button
                type="button"
                onClick={() => setOnlyRisky(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-ip bg-osmon hover:bg-brend-och text-xs font-bold text-brend cursor-pointer"
              >
                Hammasini ko'rish
              </button>
            </div>
          ) : (
            <div className="divide-y divide-ip/70">
              {visibleOrders.map((order) => {
                const active = selectedOrder?.id === order.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => onSelectOrder(order.id)}
                    className={`w-full min-h-[60px] px-5 py-3.5 text-left transition-colors duration-150 cursor-pointer space-y-2 ${
                      active
                        ? "bg-brend-och/85 shadow-[inset_4px_0_0_var(--color-brend)]"
                        : "hover:bg-osmon/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[14.5px] font-bold text-siyoh truncate">
                          {order.productName}
                        </div>
                        <div className="text-xs text-kulrang mt-0.5 tabular-nums truncate">
                          {order.lineId},{" "}
                          {order.projectedDelayDays > 0
                            ? `${order.projectedDelayDays} kun kechikish`
                            : "vaqtida ketadi"}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {order.moneyAtRiskUsd >= 50 && (
                          <span className="text-xs font-bold text-siyoh tabular-nums">
                            ${fmtNum(order.moneyAtRiskUsd)}
                          </span>
                        )}
                        <StatusPill status={order.status} label={STATUS_UZ[order.status]} />
                      </div>
                    </div>

                    <SeamTrack order={order} variant="compact" active={active} />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Selected Order Problem & 1-Click Solution */}
        {selectedOrder && (
          <section
            ref={panelRef}
            key={selectedOrder.id}
            className={`lg:col-span-7 lg:sticky lg:top-20 scroll-mt-20 bright-card rounded-2xl p-5 sm:p-6 space-y-5 animate-panel-swap ${
              flashSuccess ? "animate-success-flash" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-ip">
              <div className="min-w-0">
                <h2 className="text-[19px] font-bold tracking-tight text-siyoh truncate">
                  {selectedOrder.productName}
                </h2>
                <p className="text-[13px] text-kulrang mt-0.5 truncate">
                  {selectedOrder.lineId}, {selectedOrder.clientName}
                </p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={STATUS_UZ[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* Situation + Clear 4-Stage Visual */}
            <div className="rounded-xl bg-osmon/80 border border-ip p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-brend">Hozirgi holat</div>
                <p className="text-[14px] font-medium text-siyoh leading-relaxed">
                  {selectedOrder.blockerReason || "Ish me'yorida ketmoqda, to'siq yo'q."}
                </p>
              </div>
              <SeamTrack order={selectedOrder} variant="full" />
            </div>

            {/* 3 Simple 1-Click Rescue Actions */}
            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-siyoh">Qanday hal qilamiz?</h3>
                  {simLoading && (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brend" />
                  )}
                </div>

                <div className="space-y-2.5">
                  {scenarios.map((sc, idx) => {
                    const active = activeScenarioId === sc.scenarioId;
                    return (
                      <button
                        key={sc.scenarioId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void handlePickScenario(sc)}
                        className={`w-full min-h-[56px] rounded-xl border p-4 text-left transition-[background-color,border-color,transform,box-shadow] duration-150 cursor-pointer active:scale-[0.99] ${
                          active
                            ? "bg-brend-och border-brend ring-2 ring-brend/20"
                            : "bg-mato hover:bg-osmon/60 border-ip"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[14.5px] font-bold text-siyoh truncate">
                              {sc.titleUz}
                            </span>
                            {idx === 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-brend text-white text-[11px] font-bold shrink-0">
                                Eng yaxshi
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-xs font-bold shrink-0 tabular-nums px-2.5 py-1 rounded-lg ${
                              sc.netBenefitUsd >= 0
                                ? "bg-joyida-och text-joyida"
                                : "bg-diqqat-och text-diqqat"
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
                  <div className="rounded-xl bg-gradient-to-r from-brend-och to-joyida-och/75 border border-brend-chegara p-4 space-y-2 animate-panel-swap">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-bold text-brend tabular-nums">
                      <span>
                        Kechikish: {simResult.beforeDelayDays} kundan {simResult.afterDelayDays}{" "}
                        kunga
                      </span>
                      <span>
                        Xavf: ${fmtNum(simResult.beforeMoneyAtRiskUsd)} dan $
                        {fmtNum(simResult.afterMoneyAtRiskUsd)} ga
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Sparkles
                        aria-hidden="true"
                        className="h-4 w-4 text-brend shrink-0 mt-0.5"
                      />
                      <p className="text-[13.5px] font-medium text-siyoh leading-relaxed">
                        {simResult.aiDecisionSummaryUz}
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-brend to-brend-indigo hover:from-brend-chuqur hover:to-brend active:scale-[0.99] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-50"
                >
                  {applying ? (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  )}
                  <span>{applying ? "Saqlanmoqda…" : "Tasdiqlash va qo'llash"}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-joyida-och border border-joyida-chegara p-6 text-center space-y-2.5 animate-panel-swap">
                <div className="text-sm font-bold text-joyida">Bu buyurtma vaqtida ketadi</div>
                <p className="text-xs text-siyoh">
                  Boshqa buyurtmani tanlang yoki sehdan yangi xabar yuboring.
                </p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="min-h-[44px] mt-1 inline-flex items-center px-4 py-2 rounded-xl bg-mato hover:bg-osmon border border-joyida-chegara text-xs font-bold text-joyida transition-colors duration-150 cursor-pointer"
                >
                  Seh xabarini ochish
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 4. Three Compact Plain Summary Cards (Always Scannable, Zero Clutter) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-card-rise">
        <article className="bright-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-siyoh">Bugungi xodimlar</h3>
            <Users aria-hidden="true" className="h-4 w-4 text-brend" />
          </div>
          <div className="space-y-2">
            {data.skills.map((s) => (
              <div
                key={s.skillCode}
                className="flex items-center justify-between text-xs py-1 border-b border-ip/60 last:border-0"
              >
                <span className="font-medium text-siyoh">{s.skillLabelUz.split(" (")[0]}</span>
                <span
                  className={`font-bold tabular-nums ${
                    s.deficitCount > 0 ? "text-xavf" : "text-joyida"
                  }`}
                >
                  {s.presentCount}/{s.requiredCount}
                  {s.deficitCount > 0 ? ` (-${s.deficitCount})` : ""}
                </span>
              </div>
            ))}
          </div>
        </article>

        <article className="bright-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-siyoh">Oylik kassasi (4 hafta)</h3>
            <Wallet aria-hidden="true" className="h-4 w-4 text-brend" />
          </div>
          <div className="space-y-2">
            {data.cashflow30d.map((w) => (
              <div
                key={w.weekLabel}
                className="flex items-center justify-between text-xs py-1 border-b border-ip/60 last:border-0"
              >
                <span className="font-medium text-siyoh">{w.weekLabel}</span>
                {w.isCashGap ? (
                  <span className="font-bold text-xavf tabular-nums">
                    -{w.cashGapUzsMln.toFixed(1)} mln
                  </span>
                ) : (
                  <span className="font-semibold text-joyida tabular-nums">Yetarli</span>
                )}
              </div>
            ))}
          </div>
        </article>

        <article className="bright-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-siyoh">Ishonchli hamkor sehlar</h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-joyida">
              <Lock aria-hidden="true" className="h-3 w-3" /> Yopiq
            </span>
          </div>
          <div className="space-y-2">
            {data.subcontractors.map((p) => (
              <div
                key={p.partnerId}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-ip/60 last:border-0"
              >
                <span className="font-medium text-siyoh truncate">{p.name.split(" (")[0]}</span>
                <span className="font-bold text-brend tabular-nums shrink-0">
                  +{p.freeDailyCapacityQty}/kun
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
