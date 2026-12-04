import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Factory,
  Loader2,
  Lock,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { applyWhatIfDecision, runWhatIfSimulation } from "../../api";
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type {
  ActionScenario,
  DashboardData,
  LanguageCode,
  SimulationRequestPayload,
  SimulationResult,
  ToastNotice,
  TrafficLight,
} from "../../types";
import { AnimatedNumber } from "../shared/AnimatedNumber";
import { SeamTrack } from "../shared/SeamTrack";
import { StatusPill } from "../shared/StatusPill";

interface SolutionsViewProps {
  data: DashboardData;
  lang: LanguageCode;
  dict: MinimalDictionary;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onDecisionApplied: (fresh: DashboardData, orderId: string) => void;
  onOpenFloorTab: () => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

type OrderFilter = "ALL" | TrafficLight;

const SOL_COPY: Record<
  LanguageCode,
  {
    listTitle: string;
    emptyFilter: string;
    showAll: string;
    situationLabel: string;
    noBlocker: string;
    bestTag: string;
    cashRelief: string;
    delayShort: string;
    delayChangedTo: string;
    assignPartner: string;
    greenTitle: string;
    greenSub: string;
    smvLabel: string;
    capacityLabel: string;
    hrs: string;
  }
> = {
  uz: {
    listTitle: "Buyurtmalar ro'yxati",
    emptyFilter: "Tanlangan holat bo'yicha buyurtma yo'q.",
    showAll: "Hammasini ko'rish",
    situationLabel: "Hozirgi holat",
    noBlocker: "Ish me'yorida ketmoqda, to'siq yo'q.",
    bestTag: "Eng foydali",
    cashRelief: "Oylik kassasiga yengillik",
    delayShort: "Kechikish",
    delayChangedTo: "dan",
    assignPartner: "Sinash",
    greenTitle: "Bu buyurtma vaqtida ketadi",
    greenSub: "Qo'shimcha aralashuv talab etilmaydi. Boshqa buyurtmani tanlang yoki hisobot yuboring.",
    smvLabel: "SMV",
    capacityLabel: "Kunlik quvvat",
    hrs: "soat",
  },
  ru: {
    listTitle: "Список заказов",
    emptyFilter: "По выбранному статусу заказов нет.",
    showAll: "Показать все",
    situationLabel: "Текущая ситуация",
    noBlocker: "Пошив идёт по графику, срывов нет.",
    bestTag: "Лучший выбор",
    cashRelief: "Облегчение кассы",
    delayShort: "Задержка",
    delayChangedTo: "до",
    assignPartner: "Назначить",
    greenTitle: "Заказ укладывается в срок",
    greenSub: "Срочное вмешательство не требуется. Выберите другой заказ или отправьте отчёт.",
    smvLabel: "SMV",
    capacityLabel: "Мощность/день",
    hrs: "ч",
  },
  en: {
    listTitle: "Production orders",
    emptyFilter: "No orders match the selected filter.",
    showAll: "Show all",
    situationLabel: "Current situation",
    noBlocker: "Production running smoothly with no active blocker.",
    bestTag: "Best option",
    cashRelief: "Payroll relief",
    delayShort: "Delay",
    delayChangedTo: "to",
    assignPartner: "Assign",
    greenTitle: "Order is on track",
    greenSub: "No intervention needed. Pick another order or send a floor report.",
    smvLabel: "SMV",
    capacityLabel: "Daily capacity",
    hrs: "hrs",
  },
};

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

export function SolutionsView({
  data,
  lang,
  dict,
  selectedOrderId,
  onSelectOrder,
  onDecisionApplied,
  onOpenFloorTab,
  onNotice,
}: SolutionsViewProps): React.JSX.Element {
  const copy = SOL_COPY[lang];
  const [filter, setFilter] = useState<OrderFilter>("ALL");
  const [showCustomSliders, setShowCustomSliders] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [params, setParams] = useState<SimulationRequestPayload>(() =>
    baseSimPayload(selectedOrderId)
  );
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [flashSuccess, setFlashSuccess] = useState<boolean>(false);

  const panelRef = useRef<HTMLElement>(null);
  const simSeqRef = useRef<number>(0);
  const debounceRef = useRef<number | null>(null);

  const selectedOrder =
    data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0];

  const visibleOrders =
    filter === "ALL" ? data.orders : data.orders.filter((o) => o.status === filter);

  const stageLabels: [string, string, string, string] = [
    dict.orders.stageCut,
    dict.orders.stageSew,
    dict.orders.stageQc,
    dict.orders.stagePack,
  ];

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedOrder) {
      return;
    }
    const seq = ++simSeqRef.current;
    let cancelled = false;

    if (selectedOrder.status === "GREEN") {
      setActiveScenarioId(null);
      setParams(baseSimPayload(selectedOrder.id));
      setSimResult(null);
      setSimLoading(false);
      return;
    }

    const preloadedTop =
      data.aiTopScenarios[0]?.recommendedParams.order_id === selectedOrder.id
        ? data.aiTopScenarios[0]
        : null;

    setSimLoading(true);

    async function loadTopPreview(): Promise<void> {
      try {
        if (preloadedTop) {
          setActiveScenarioId(preloadedTop.scenarioId);
          setParams(preloadedTop.recommendedParams);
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
          setParams(baseSimPayload(selectedOrder.id));
          setSimResult(baseRes);
          return;
        }
        setActiveScenarioId(top.scenarioId);
        setParams(top.recommendedParams);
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

    void loadTopPreview();
    return () => {
      cancelled = true;
    };
  }, [
    selectedOrder?.id,
    selectedOrder?.status,
    selectedOrder?.balanceDiscrepancyQty,
    data.aiTopScenarios,
  ]);

  async function runLiveSim(nextPayload: SimulationRequestPayload): Promise<void> {
    const seq = ++simSeqRef.current;
    setSimLoading(true);
    try {
      const res = await runWhatIfSimulation(nextPayload);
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

  function handlePickScenario(sc: ActionScenario): void {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setActiveScenarioId(sc.scenarioId);
    setParams(sc.recommendedParams);
    void runLiveSim(sc.recommendedParams);
  }

  function updateSliderParam<K extends keyof SimulationRequestPayload>(
    key: K,
    value: SimulationRequestPayload[K]
  ): void {
    if (!selectedOrder) {
      return;
    }
    const next: SimulationRequestPayload = {
      ...params,
      order_id: selectedOrder.id,
      [key]: value,
    };
    setActiveScenarioId(null);
    setParams(next);

    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      void runLiveSim(next);
    }, 160);
  }

  function handleAssignSubcontract(qty: number): void {
    if (!selectedOrder) {
      return;
    }
    setShowCustomSliders(true);
    const next: SimulationRequestPayload = {
      ...params,
      order_id: selectedOrder.id,
      subcontract_qty: qty,
    };
    setActiveScenarioId("SUBCONTRACT");
    setParams(next);
    void runLiveSim(next);
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function handleApply(): Promise<void> {
    if (!selectedOrder) {
      return;
    }
    setApplying(true);
    try {
      const res = await applyWhatIfDecision({
        ...params,
        order_id: selectedOrder.id,
      });
      setSimResult(res.simulation);
      setFlashSuccess(true);
      window.setTimeout(() => setFlashSuccess(false), 950);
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

  const scenarios =
    simResult?.scenarios ??
    (data.aiTopScenarios[0]?.recommendedParams.order_id === selectedOrder?.id
      ? data.aiTopScenarios
      : []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Filterable Orders Selector */}
        <section className="lg:col-span-5 bright-card rounded-2xl overflow-hidden animate-card-rise">
          <div className="px-5 py-4 border-b border-ip bg-gradient-to-r from-brend-och/60 to-mato space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-siyoh">{copy.listTitle}</h2>
              <span className="text-xs font-semibold text-brend tabular-nums">
                {visibleOrders.length} / {data.orders.length}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl bg-osmon-chuqur p-1 text-[11.5px]">
              {(
                [
                  { id: "ALL", label: dict.orders.all },
                  { id: "RED", label: dict.status.RED },
                  { id: "YELLOW", label: dict.status.YELLOW },
                  { id: "GREEN", label: dict.status.GREEN },
                ] as const
              ).map((item) => {
                const activeFilter = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={activeFilter}
                    onClick={() => setFilter(item.id)}
                    className={`min-h-[38px] px-2 py-1 rounded-lg font-semibold transition-colors duration-150 cursor-pointer truncate ${
                      activeFilter
                        ? "bg-mato text-brend shadow-xs"
                        : "text-kulrang hover:text-siyoh"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-kulrang">{copy.emptyFilter}</p>
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-ip bg-osmon hover:bg-brend-och text-xs font-semibold text-brend transition-colors duration-150 cursor-pointer"
              >
                {copy.showAll}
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
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            translate="no"
                            className="text-[11px] font-bold text-brend shrink-0"
                          >
                            {order.id}
                          </span>
                          <span className="text-[14px] font-bold text-siyoh truncate">
                            {order.productName}
                          </span>
                        </div>
                        <div className="text-xs text-kulrang mt-0.5 tabular-nums truncate">
                          {order.lineId},{" "}
                          {order.projectedDelayDays > 0
                            ? `${order.projectedDelayDays} ${dict.days}`
                            : dict.onTime}
                          {order.balanceDiscrepancyQty > 0
                            ? `, ${order.balanceDiscrepancyQty} ${dict.pcs}`
                            : ""}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {order.moneyAtRiskUsd >= 50 && (
                          <span className="text-xs font-bold text-siyoh tabular-nums">
                            ${fmtNum(order.moneyAtRiskUsd)}
                          </span>
                        )}
                        <StatusPill status={order.status} label={dict.status[order.status]} />
                      </div>
                    </div>

                    <SeamTrack order={order} variant="compact" active={active} />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Sticky What-If Command Studio */}
        {selectedOrder && (
          <section
            ref={panelRef}
            key={selectedOrder.id}
            className={`lg:col-span-7 lg:sticky lg:top-20 scroll-mt-20 bright-card rounded-2xl p-5 sm:p-6 space-y-5 animate-panel-swap ${
              flashSuccess ? "animate-success-flash" : ""
            }`}
          >
            {/* Order Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-ip">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    translate="no"
                    className="px-2.5 py-0.5 rounded-md bg-brend text-white text-xs font-bold"
                  >
                    {selectedOrder.id}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-osmon-chuqur text-xs font-semibold text-siyoh">
                    {selectedOrder.businessModel}
                  </span>
                  <span className="text-xs font-medium text-kulrang tabular-nums">
                    {copy.smvLabel}: {selectedOrder.smvMinutes} min | {copy.capacityLabel}:{" "}
                    {fmtNum(selectedOrder.dailyCapacityQty)} {dict.pcs}
                  </span>
                </div>
                <h2 className="mt-2 text-[20px] font-bold tracking-tight text-siyoh">
                  {selectedOrder.productName}
                </h2>
                <p className="text-[13px] text-kulrang mt-0.5">
                  {selectedOrder.lineId}, {selectedOrder.clientName}
                </p>
              </div>
              <StatusPill
                status={simResult?.afterStatus ?? selectedOrder.status}
                label={dict.status[simResult?.afterStatus ?? selectedOrder.status]}
              />
            </div>

            {/* Situation + 4-Stage Color Track */}
            <div className="rounded-xl bg-osmon/80 border border-ip p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-brend">{copy.situationLabel}</div>
                <p className="text-[14px] text-siyoh font-medium leading-relaxed">
                  {selectedOrder.blockerReason || copy.noBlocker}
                </p>
              </div>
              <SeamTrack
                order={selectedOrder}
                variant="full"
                stageLabels={stageLabels}
                pcsWord={dict.pcs}
              />
            </div>

            {selectedOrder.status !== "GREEN" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-siyoh">
                    {dict.orders.scenariosLabel}
                  </h3>
                  <div className="flex items-center gap-2">
                    {simLoading && (
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brend" />
                    )}
                    <button
                      type="button"
                      aria-expanded={showCustomSliders}
                      onClick={() => setShowCustomSliders((v) => !v)}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                        showCustomSliders
                          ? "bg-brend text-white border-brend"
                          : "bg-mato hover:bg-brend-och border-ip text-siyoh"
                      }`}
                    >
                      <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{dict.orders.customToggle}</span>
                    </button>
                  </div>
                </div>

                {/* 3 Recommended 1-Click Cards */}
                <div className="grid grid-cols-1 gap-2.5">
                  {scenarios.map((sc, idx) => {
                    const active = activeScenarioId === sc.scenarioId;
                    return (
                      <button
                        key={sc.scenarioId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handlePickScenario(sc)}
                        className={`w-full min-h-[56px] rounded-xl border p-4 text-left transition-[background-color,border-color,transform,box-shadow] duration-150 cursor-pointer active:scale-[0.99] ${
                          active
                            ? "bg-brend-och border-brend ring-2 ring-brend/20"
                            : "bg-mato hover:bg-osmon/60 border-ip"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[14.5px] font-bold text-siyoh">
                              {sc.titleUz}
                            </span>
                            {idx === 0 && (
                              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-brend to-brend-indigo text-white text-[11px] font-bold shrink-0">
                                {copy.bestTag}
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
                              ? `+$${fmtNum(sc.netBenefitUsd)}`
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

                {/* Interactive Manual What-If Sliders */}
                {showCustomSliders && (
                  <div className="rounded-xl bg-osmon border border-brend-chegara p-4 space-y-4 animate-panel-swap">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <label htmlFor="sl-overlock" className="text-siyoh">
                            {dict.orders.sliderOverlock}
                          </label>
                          <span className="text-brend tabular-nums">+{params.extra_overlock}</span>
                        </div>
                        <input
                          id="sl-overlock"
                          type="range"
                          min={0}
                          max={6}
                          step={1}
                          value={params.extra_overlock}
                          onChange={(e) =>
                            updateSliderParam("extra_overlock", Number(e.target.value))
                          }
                          className="bright-slider"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <label htmlFor="sl-overtime" className="text-siyoh">
                            {dict.orders.sliderOvertime}
                          </label>
                          <span className="text-brend tabular-nums">
                            +{params.overtime_hours} {copy.hrs}
                          </span>
                        </div>
                        <input
                          id="sl-overtime"
                          type="range"
                          min={0}
                          max={5}
                          step={0.5}
                          value={params.overtime_hours}
                          onChange={(e) =>
                            updateSliderParam("overtime_hours", Number(e.target.value))
                          }
                          className="bright-slider"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <label htmlFor="sl-subcontract" className="text-siyoh">
                            {dict.orders.sliderSubcontract}
                          </label>
                          <span className="text-brend tabular-nums">
                            {fmtNum(params.subcontract_qty)} {dict.pcs}
                          </span>
                        </div>
                        <input
                          id="sl-subcontract"
                          type="range"
                          min={0}
                          max={1500}
                          step={50}
                          value={params.subcontract_qty}
                          onChange={(e) =>
                            updateSliderParam("subcontract_qty", Number(e.target.value))
                          }
                          className="bright-slider"
                        />
                      </div>
                    </div>

                    <label className="min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl bg-mato border border-ip cursor-pointer">
                      <input
                        type="checkbox"
                        checked={params.resolve_blocker}
                        onChange={(e) => updateSliderParam("resolve_blocker", e.target.checked)}
                        className="h-4 w-4 accent-brend rounded cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-siyoh">
                        {dict.orders.toggleBlocker}
                      </span>
                    </label>
                  </div>
                )}

                {/* Before / After Impact Grid + Grounded AI Advice */}
                {simResult && (
                  <div className="rounded-xl bg-gradient-to-br from-brend-och via-mato to-joyida-och/70 border border-brend-chegara p-4 space-y-3 animate-panel-swap">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-lg bg-mato border border-ip p-2.5">
                        <div className="text-[11px] font-medium text-kulrang">
                          {copy.delayShort}
                        </div>
                        <div className="mt-1 text-sm font-bold text-siyoh tabular-nums">
                          {simResult.beforeDelayDays} {copy.delayChangedTo}{" "}
                          <span className="text-joyida">{simResult.afterDelayDays}</span>{" "}
                          {dict.days}
                        </div>
                      </div>

                      <div className="rounded-lg bg-mato border border-ip p-2.5">
                        <div className="text-[11px] font-medium text-kulrang">
                          {dict.orders.beforeAfterRisk}
                        </div>
                        <div className="mt-1 text-sm font-bold text-siyoh tabular-nums">
                          $<AnimatedNumber value={simResult.afterMoneyAtRiskUsd} />
                        </div>
                      </div>

                      <div className="rounded-lg bg-mato border border-ip p-2.5">
                        <div className="text-[11px] font-medium text-kulrang">
                          {dict.orders.netProfitLabel}
                        </div>
                        <div
                          className={`mt-1 text-sm font-bold tabular-nums ${
                            simResult.netBenefitUsd >= 0 ? "text-joyida" : "text-diqqat"
                          }`}
                        >
                          {simResult.netBenefitUsd >= 0 ? "+" : "-"}$
                          <AnimatedNumber value={Math.abs(simResult.netBenefitUsd)} />
                        </div>
                      </div>

                      <div className="rounded-lg bg-mato border border-ip p-2.5">
                        <div className="text-[11px] font-medium text-kulrang">
                          {copy.cashRelief}
                        </div>
                        <div className="mt-1 text-sm font-bold text-brend tabular-nums">
                          +<AnimatedNumber value={simResult.cashGapReducedUzsMln} decimals={1} />{" "}
                          {dict.mlnUzs}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 pt-1">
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
                  <span>{applying ? dict.orders.applyingBtn : dict.orders.applyBtn}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-joyida-och border border-joyida-chegara p-6 text-center space-y-2.5 animate-panel-swap">
                <div className="text-sm font-bold text-joyida">{copy.greenTitle}</div>
                <p className="text-xs text-siyoh">{copy.greenSub}</p>
                <button
                  type="button"
                  onClick={onOpenFloorTab}
                  className="min-h-[44px] mt-1 inline-flex items-center px-4 py-2 rounded-xl bg-mato hover:bg-osmon border border-joyida-chegara text-xs font-bold text-joyida transition-colors duration-150 cursor-pointer"
                >
                  {dict.overview.sendReportCta}
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Bottom: Trusted Closed-Network Subcontractor Workshops */}
      <section className="bright-card rounded-2xl overflow-hidden animate-card-rise">
        <div className="px-5 sm:px-6 py-4 border-b border-ip bg-gradient-to-r from-joyida-och/60 via-mato to-brend-och/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-brend-och text-brend border border-brend-chegara flex items-center justify-center shrink-0"
            >
              <Factory className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-siyoh">{dict.cluster.partnersTitle}</h2>
              <p className="text-xs text-kulrang mt-0.5">{dict.cluster.partnersSub}</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-joyida-och border border-joyida-chegara text-xs font-semibold text-joyida">
            <Lock aria-hidden="true" className="h-3.5 w-3.5" />
            {dict.cluster.privacyBadge}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 sm:p-5 bg-osmon/40">
          {data.subcontractors.map((p) => (
            <article
              key={p.partnerId}
              className="bright-card bright-card-hover rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14.5px] font-bold text-siyoh">{p.name}</h3>
                    <div className="text-xs text-kulrang mt-0.5">{p.district}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-moviy-och border border-moviy-chegara text-[11px] font-bold text-moviy shrink-0">
                    {p.qualityScore}
                  </span>
                </div>

                <p className="text-xs text-siyoh font-medium">{p.specialty}</p>
              </div>

              <div className="pt-3 border-t border-ip flex items-center justify-between gap-2">
                <div className="text-xs tabular-nums">
                  <div className="font-bold text-joyida">
                    +{fmtNum(p.freeDailyCapacityQty)} {dict.cluster.perDay}
                  </div>
                  <div className="text-kulrang">${p.costPerUnitUsd.toFixed(2)} / {dict.pcs}</div>
                </div>

                {selectedOrder && selectedOrder.status !== "GREEN" && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAssignSubcontract(Math.min(600, p.freeDailyCapacityQty * 2))
                    }
                    className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brend-och hover:bg-brend text-brend hover:text-white border border-brend-chegara text-xs font-bold transition-colors duration-150 cursor-pointer"
                  >
                    <TrendingUp aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{copy.assignPartner}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
