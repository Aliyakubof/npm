import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { useLanguage } from "../../../../context/LanguageContext";
import { useTour } from "../../../../context/TourContext";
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
  const { t, tr } = useLanguage();
  const { activeStepId, getTourCardClass } = useTour();
  const [onlyRisky, setOnlyRisky] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<SimulationRequestPayload | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const simSeqRef = useRef<number>(0);
  const topScenariosRef = useRef<ActionScenario[]>(data.aiTopScenarios);
  topScenariosRef.current = data.aiTopScenarios;

  const selectedOrder =
    data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0];

  const visibleOrders = onlyRisky
    ? data.orders.filter((o) => o.status !== "GREEN")
    : data.orders;

  const topAlert = data.balanceAlerts[0] ?? null;

  const orderSyncKey = selectedOrder
    ? `${selectedOrder.id}:${selectedOrder.status}:${selectedOrder.balanceDiscrepancyQty}:${selectedOrder.projectedDelayDays}:${selectedOrder.remainingQty}`
    : "";

  useEffect(() => {
    if (!selectedOrder) {
      return;
    }
    const orderId = selectedOrder.id;
    const orderStatus = selectedOrder.status;
    const seq = ++simSeqRef.current;
    let cancelled = false;

    if (orderStatus === "GREEN") {
      setActiveScenarioId(null);
      setSelectedPayload(null);
      setSimResult(null);
      setSimLoading(false);
      return;
    }

    const currentTopScenarios = topScenariosRef.current;
    const preloadedTop =
      currentTopScenarios[0]?.recommendedParams.order_id === orderId
        ? currentTopScenarios[0]
        : null;

    setSimResult(null);
    setActiveScenarioId(preloadedTop ? preloadedTop.scenarioId : null);
    setSelectedPayload(preloadedTop ? preloadedTop.recommendedParams : null);
    setSimLoading(true);

    async function loadTopOption(): Promise<void> {
      try {
        if (preloadedTop) {
          const res = await runWhatIfSimulation(preloadedTop.recommendedParams);
          if (!cancelled && simSeqRef.current === seq) {
            setSimResult(res);
          }
          return;
        }

        const baseRes = await runWhatIfSimulation(baseSimPayload(orderId));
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
  }, [orderSyncKey]);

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
        err instanceof Error ? err.message : t.inspector.simError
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
      activeSimResult?.scenarios[0]?.recommendedParams ??
      baseSimPayload(selectedOrder.id);
    setApplying(true);
    try {
      const res = await applyWhatIfDecision(payload);
      setSimResult(res.simulation);
      onDecisionApplied(res.dashboard, selectedOrder.id);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.inspector.applyError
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

  const activeSimResult =
    selectedOrder && simResult && simResult.orderId === selectedOrder.id
      ? simResult
      : null;

  const scenarios =
    activeSimResult?.scenarios ??
    (data.aiTopScenarios[0]?.recommendedParams.order_id === selectedOrder?.id
      ? data.aiTopScenarios
      : []);

  const workspaceTourActive =
    activeStepId === "control-orders" || activeStepId === "control-inspector";

  return (
    <div className="space-y-5">
      {/* 1. Three Separate White KPI Cards */}
      <section
        data-tour="control-kpi"
        aria-label={t.kpi.riskyOrders}
        className={`grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 ${
          activeStepId === "control-kpi"
            ? "tour-card-transition tour-card-active bg-[#F6F8FB] p-1.5 -m-1.5 sm:p-2.5 sm:-m-2.5 rounded-2xl"
            : "tour-card-transition"
        }`}
      >
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-xavf shrink-0" />
            <span>{t.kpi.riskyOrders}</span>
          </div>
          <div className="mt-1.5 text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-[#0F172A] tabular-nums">
            <AnimatedNumber value={data.kpi.redCount} />
            <span className="ml-1.5 text-sm font-normal text-[#64748B]">
              / {data.kpi.totalOrders} {t.kpi.ordersCountUnit}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#10B981] shrink-0" />
            <span>{t.kpi.moneyAtRisk}</span>
          </div>
          <div className="mt-1.5 text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-[#0F172A] tabular-nums">
            $<AnimatedNumber value={data.kpi.totalMoneyAtRiskUsd} />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-diqqat shrink-0" />
            <span>{t.kpi.unaccountedGarments}</span>
          </div>
          <div className="mt-1.5 text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-diqqat tabular-nums">
            <AnimatedNumber value={data.kpi.totalPripiskaUnits} />
            <span className="ml-1.5 text-sm font-normal text-[#64748B]">{t.kpi.piecesUnit}</span>
          </div>
        </div>
      </section>

      {/* 2. Priority Alert Row */}
      {topAlert && (
        <section
          data-tour="control-alert"
          className={`bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 ${getTourCardClass(
            "control-alert"
          )}`}
        >
          <p className="text-[13px] sm:text-[14px] text-[#0F172A] leading-relaxed min-w-0 sm:flex-1">
            <span className="text-[#B91C1C] font-semibold mr-1.5">{t.alert.prefix}</span>
            {tr(topAlert.messageUz)}
          </p>
          <button
            type="button"
            onClick={() => handleFocusAlertOrder(topAlert.orderId)}
            className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0"
          >
            {t.alert.resolveBtn}
          </button>
        </section>
      )}

      {/* 3. Unified Master-Detail Workspace Sheet */}
      <section
        className={`bg-white border border-[#E2E8F0] rounded-xl shadow-xs grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] items-start ${
          workspaceTourActive ? "overflow-visible" : "overflow-hidden"
        }`}
      >
        {/* Left: Clean Orders Ledger */}
        <div
          data-tour="control-orders"
          className={`lg:col-span-5 bg-white rounded-t-xl lg:rounded-tr-none lg:rounded-l-xl ${getTourCardClass(
            "control-orders"
          )}`}
        >
          <div className="px-4 sm:px-5 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] rounded-t-xl lg:rounded-tr-none lg:rounded-tl-xl">
            <h2 className="text-sm font-bold text-[#0F172A]">{t.orders.title}</h2>
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                aria-pressed={!onlyRisky}
                onClick={() => setOnlyRisky(false)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${!onlyRisky
                  ? "bg-[#ECFDF5] text-[#065F46]"
                  : "text-[#64748B] hover:text-[#0F172A] hover:bg-white"
                  }`}
              >
                {t.orders.all} ({data.orders.length})
              </button>
              <button
                type="button"
                aria-pressed={onlyRisky}
                onClick={() => setOnlyRisky(true)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${onlyRisky
                  ? "bg-[#ECFDF5] text-[#065F46]"
                  : "text-[#64748B] hover:text-[#0F172A] hover:bg-white"
                  }`}
              >
                {t.orders.problematic} ({data.kpi.redCount + data.kpi.yellowCount})
              </button>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#64748B]">
                {t.orders.noneProblematic}
              </p>
              <button
                type="button"
                onClick={() => setOnlyRisky(false)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#065F46] cursor-pointer"
              >
                {t.orders.showAll}
              </button>
            </div>
          ) : (
            <div className="py-1">
              {visibleOrders.map((order, idx) => {
                const active = selectedOrder?.id === order.id;
                const nextActive = visibleOrders[idx + 1]?.id === selectedOrder?.id;
                const showDivider = idx < visibleOrders.length - 1 && !active && !nextActive;
                return (
                  <React.Fragment key={order.id}>
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => onSelectOrder(order.id)}
                      className={`w-[calc(100%-0.75rem)] sm:w-[calc(100%-1rem)] mx-1.5 sm:mx-2 my-1 px-2.5 sm:px-3 py-2.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer flex items-center gap-2.5 sm:gap-3 ${active
                        ? "bg-[#ECFDF5] border-[#10B981]/40"
                        : "bg-transparent border-transparent hover:bg-[#F8FAFC]"
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-1 h-10 rounded-full shrink-0 ${active ? "bg-[#10B981]" : "bg-transparent"}`}
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-x-2 gap-y-1">
                          <div className="min-w-[155px] sm:min-w-0 flex-1">
                            <div className="text-[14px] font-semibold text-[#0F172A] truncate">
                              {tr(order.productName)}
                            </div>
                            <div className="text-xs text-[#64748B] mt-0.5 tabular-nums truncate">
                              {tr(order.lineId)},{" "}
                              {order.projectedDelayDays > 0
                                ? `${order.projectedDelayDays} ${t.orders.delaySuffix}`
                                : t.orders.onTime}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {order.moneyAtRiskUsd >= 50 && (
                              <span className="text-xs font-semibold text-[#0F172A] tabular-nums">
                                ${fmtNum(order.moneyAtRiskUsd)}
                              </span>
                            )}
                            <StatusPill status={order.status} label={t.status[order.status]} />
                          </div>
                        </div>

                        <SeamTrack order={order} variant="compact" active={active} />
                      </div>
                    </button>
                    {showDivider && <div className="mx-5 h-px bg-[#E2E8F0]" />}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Order Decision Inspector */}
        {selectedOrder && (
          <div
            data-tour="control-inspector"
            ref={panelRef}
            key={selectedOrder.id}
            className={`lg:col-span-7 bg-white rounded-b-xl lg:rounded-bl-none lg:rounded-r-xl p-4 sm:p-6 space-y-5 scroll-mt-32 lg:scroll-mt-20 animate-panel-swap ${getTourCardClass(
              "control-inspector"
            )}`}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5 sm:gap-3 pb-4 border-b border-[#E2E8F0]">
              <div className="min-w-0 flex-1">
                <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight text-[#0F172A] break-words sm:truncate">
                  {tr(selectedOrder.productName)}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5 break-words sm:truncate">
                  <span translate="no" className="font-semibold text-[#0F172A]">
                    {selectedOrder.id}
                  </span>{" "}
                  - {tr(selectedOrder.lineId)}, {tr(selectedOrder.clientName)}
                </p>
              </div>
              <StatusPill
                status={selectedOrder.status}
                label={t.status[selectedOrder.status]}
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-[14px] text-[#0F172A] leading-relaxed">
                <span className="font-semibold text-[#475569] mr-1.5">{t.inspector.statusLabel}</span>
                {selectedOrder.blockerReason ? tr(selectedOrder.blockerReason) : t.inspector.noBlocker}
              </p>
              <SeamTrack order={selectedOrder} variant="full" />
            </div>

            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-3.5 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                    {t.inspector.howToSolve}
                  </h3>
                  {simLoading && (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#10B981]" />
                  )}
                </div>

                {/* Clean Unified Radio Cards */}
                <div className="space-y-2.5">
                  {scenarios.map((sc, idx) => {
                    const active =
                      activeScenarioId !== null
                        ? activeScenarioId === sc.scenarioId
                        : idx === 0;
                    return (
                      <label
                        key={sc.scenarioId}
                        className={`w-full px-3.5 sm:px-4 py-3 text-left rounded-xl border transition-colors duration-150 cursor-pointer flex items-start gap-3 ${active
                          ? "bg-[#ECFDF5]/60 border-[#10B981] ring-1 ring-[#10B981]"
                          : "bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]"
                          }`}
                      >
                        <input
                          type="radio"
                          name={`what-if-scenario-${selectedOrder.id}`}
                          value={sc.scenarioId}
                          checked={active}
                          onChange={() => void handlePickScenario(sc)}
                          className="sr-only peer"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#10B981] peer-focus-visible:ring-offset-1 ${active
                            ? "w-5 h-5 rounded-full border-[6px] border-[#10B981] bg-white shrink-0"
                            : "w-5 h-5 rounded-full border-2 border-[#CBD5E1] bg-white shrink-0"
                            }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[14px] font-semibold text-[#0F172A]">
                              {tr(sc.titleUz)}
                            </span>
                            <span
                              className={`text-xs font-bold tabular-nums shrink-0 ${sc.netBenefitUsd >= 0 ? "text-[#059669]" : "text-diqqat"
                                }`}
                            >
                              {sc.netBenefitUsd >= 0
                                ? `+$${fmtNum(sc.netBenefitUsd)} ${t.inspector.profitSuffix}`
                                : `-$${fmtNum(Math.abs(sc.netBenefitUsd))}`}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                            {tr(sc.descriptionUz)}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {activeSimResult && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-4 py-3 space-y-1.5 text-[13px]">
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-[#065F46] tabular-nums">
                      <span>
                        {t.inspector.delayTransition(
                          activeSimResult.beforeDelayDays,
                          activeSimResult.afterDelayDays
                        )}
                      </span>
                      <span>
                        {t.inspector.riskTransition(
                          fmtNum(activeSimResult.beforeMoneyAtRiskUsd),
                          fmtNum(activeSimResult.afterMoneyAtRiskUsd)
                        )}
                      </span>
                    </div>
                    <p className="text-[#065F46] leading-relaxed">
                      <span className="font-semibold">{t.inspector.advicePrefix} </span>
                      {tr(activeSimResult.aiDecisionSummaryUz)}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-sm font-medium shadow-xs inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                >
                  {applying ? (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  )}
                  <span>{applying ? t.inspector.saving : t.inspector.applyBtn}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-5 py-5 space-y-2">
                <div className="text-sm font-semibold text-[#065F46]">
                  {t.inspector.onTrackTitle}
                </div>
                <p className="text-xs text-[#065F46]/90">
                  {t.inspector.onTrackDesc}
                </p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="min-h-[40px] mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#A7F3D0] text-xs font-medium text-[#065F46] transition-colors duration-150 cursor-pointer"
                >
                  {t.inspector.openFloorBtn}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Three Separate Bottom Operational Cards */}
      <section
        data-tour="control-bottom"
        className={`grid grid-cols-1 md:grid-cols-3 gap-4 ${
          activeStepId === "control-bottom"
            ? "tour-card-transition tour-card-active bg-[#F6F8FB] p-1.5 -m-1.5 sm:p-2.5 sm:-m-2.5 rounded-2xl"
            : "tour-card-transition"
        }`}
      >
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs space-y-2.5">
          <h3 className="text-xs font-bold text-[#475569]">{t.bottom.staffTitle}</h3>
          <div className="space-y-1.5">
            {data.skills.map((s) => (
              <div key={s.skillCode} className="flex items-center justify-between gap-2 text-xs py-0.5">
                <span className="text-[#0F172A] min-w-0 truncate">{tr(s.skillLabelUz.split(" (")[0])}</span>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${s.deficitCount > 0 ? "text-xavf" : "text-joyida"
                    }`}
                >
                  {s.presentCount}/{s.requiredCount}
                  {s.deficitCount > 0 ? ` (-${s.deficitCount})` : ""}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs space-y-2.5">
          <h3 className="text-xs font-bold text-[#475569]">{t.bottom.cashflowTitle}</h3>
          <div className="space-y-1.5">
            {data.cashflow30d.map((w) => (
              <div key={w.weekLabel} className="flex items-center justify-between gap-2 text-xs py-0.5">
                <span className="text-[#0F172A] min-w-0 truncate">{tr(w.weekLabel)}</span>
                {w.isCashGap ? (
                  <span className="font-semibold text-xavf tabular-nums shrink-0">
                    -{w.cashGapUzsMln.toFixed(1)} {t.bottom.mlnUnit}
                  </span>
                ) : (
                  <span className="font-medium text-joyida tabular-nums shrink-0">{t.bottom.sufficient}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#475569] truncate">{t.bottom.partnersTitle}</h3>
            <span className="text-[11px] font-semibold text-[#059669] shrink-0">{t.bottom.activeBadge}</span>
          </div>
          <div className="space-y-1.5">
            {data.subcontractors.map((p) => (
              <div
                key={p.partnerId}
                className="flex items-center justify-between gap-2 text-xs py-0.5"
              >
                <span className="text-[#0F172A] min-w-0 truncate">{tr(p.name.split(" (")[0])}</span>
                <span className="font-semibold text-[#059669] tabular-nums shrink-0">
                  +{p.freeDailyCapacityQty}/{t.bottom.perDayUnit}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
