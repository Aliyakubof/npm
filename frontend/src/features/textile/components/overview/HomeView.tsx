import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  applyWhatIfDecision,
  createOrder,
  deleteOrder,
  runWhatIfSimulation,
  updateOrder,
} from "../../api";
import { fmtNum } from "../../i18n";
import type {
  ActionScenario,
  DashboardData,
  OrderCreateInput,
  OrderUpdateInput,
  SimulationRequestPayload,
  SimulationResult,
  TextileOrder,
  ToastNotice,
} from "../../types";
import { AnimatedNumber } from "../shared/AnimatedNumber";
import { SeamTrack } from "../shared/SeamTrack";
import { StatusPill } from "../shared/StatusPill";
import { OrderFormModal } from "./OrderFormModal";

interface HomeViewProps {
  data: DashboardData;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onDataUpdated: (fresh: DashboardData, focusOrderId?: string) => void;
  onDecisionApplied: (fresh: DashboardData, orderId: string) => void;
  onOpenFloorTab: () => void;
  onOpenSettingsTab: () => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
  onUnauthorized?: () => void;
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
  onDataUpdated,
  onDecisionApplied,
  onOpenFloorTab,
  onOpenSettingsTab,
  onNotice,
  onUnauthorized,
}: HomeViewProps): React.JSX.Element {
  const [onlyRisky, setOnlyRisky] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [applying, setApplying] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<SimulationRequestPayload | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  const [modalMode, setModalMode] = useState<"closed" | "create" | "edit">("closed");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const simSeqRef = useRef<number>(0);
  const latestScenariosRef = useRef<ActionScenario[]>(data.aiTopScenarios);
  latestScenariosRef.current = data.aiTopScenarios;

  const selectedOrder: TextileOrder | undefined =
    data.orders.find((o) => o.id === selectedOrderId) ?? data.orders[0];

  const orderFingerprint = selectedOrder
    ? [
        selectedOrder.id,
        selectedOrder.status,
        selectedOrder.sewnQty,
        selectedOrder.qcPassedQty,
        selectedOrder.defectQty,
        selectedOrder.packedQty,
        selectedOrder.presentWorkers,
        selectedOrder.absentOverlock,
        selectedOrder.absentRaspashivka,
        selectedOrder.deadlineDays,
        selectedOrder.blockerReason,
      ].join("|")
    : "";

  const visibleOrders = onlyRisky
    ? data.orders.filter((o) => o.status !== "GREEN")
    : data.orders;

  const topAlert = data.balanceAlerts[0] ?? null;

  useEffect(() => {
    setConfirmDeleteId(null);
  }, [selectedOrder?.id]);

  useEffect(() => {
    if (!selectedOrder) {
      setActiveScenarioId(null);
      setSelectedPayload(null);
      setSimResult(null);
      setSimLoading(false);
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

    const topSeeded = latestScenariosRef.current[0];
    const preloadedTop =
      topSeeded && topSeeded.recommendedParams.order_id === selectedOrder.id
        ? topSeeded
        : null;

    setSimLoading(true);
    const currentId = selectedOrder.id;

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

        const baseRes = await runWhatIfSimulation(baseSimPayload(currentId));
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
      } catch (err) {
        if (err instanceof Error && err.name === "UnauthorizedError") {
          onUnauthorized?.();
          return;
        }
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
  }, [orderFingerprint]);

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
      if (err instanceof Error && err.name === "UnauthorizedError") {
        onUnauthorized?.();
        return;
      }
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
      onDecisionApplied(res.dashboard, selectedOrder.id);
    } catch (err) {
      if (err instanceof Error && err.name === "UnauthorizedError") {
        onUnauthorized?.();
        return;
      }
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : "Qarorni saqlab bo'lmadi, qayta urining"
      );
    } finally {
      setApplying(false);
    }
  }

  async function handleCreateOrder(payload: OrderCreateInput): Promise<void> {
    const fresh = await createOrder(payload);
    onDataUpdated(fresh, payload.order_id);
    onNotice?.("success", `${payload.order_id} buyurtmasi qo'shildi`);
  }

  async function handleUpdateOrder(orderId: string, payload: OrderUpdateInput): Promise<void> {
    const fresh = await updateOrder(orderId, payload);
    onDataUpdated(fresh, orderId);
    onNotice?.("success", `${orderId} buyurtmasi yangilandi`);
  }

  async function handleDeleteOrder(orderId: string): Promise<void> {
    if (confirmDeleteId !== orderId) {
      setConfirmDeleteId(orderId);
      return;
    }
    setDeleting(true);
    try {
      const fresh = await deleteOrder(orderId);
      setConfirmDeleteId(null);
      onDataUpdated(fresh, fresh.orders[0]?.id);
      onNotice?.("info", `${orderId} o'chirildi`);
    } catch (err) {
      if (err instanceof Error && err.name === "UnauthorizedError") {
        onUnauthorized?.();
        return;
      }
      onNotice?.("warning", err instanceof Error ? err.message : "O'chirishda xatolik");
    } finally {
      setDeleting(false);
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
    <div className="space-y-5">
      {/* 1. Unified Summary Strip */}
      <section
        aria-label="Asosiy raqamlar"
        className="sheet rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-ip"
      >
        <div className="px-5 py-4 sm:py-5">
          <div className="flex items-center gap-2 text-xs font-medium text-kulrang">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-xavf" />
            <span>Xavfli buyurtmalar</span>
          </div>
          <div className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight text-siyoh tabular-nums">
            <AnimatedNumber value={data.kpi.redCount} />
            <span className="ml-1.5 text-sm font-normal text-kulrang-och">
              / {data.kpi.totalOrders} ta
            </span>
          </div>
        </div>

        <div className="px-5 py-4 sm:py-5">
          <div className="flex items-center gap-2 text-xs font-medium text-kulrang">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brend" />
            <span>Jarima va brak xavfi</span>
          </div>
          <div className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight text-siyoh tabular-nums">
            $<AnimatedNumber value={data.kpi.totalMoneyAtRiskUsd} />
          </div>
        </div>

        <div className="px-5 py-4 sm:py-5">
          <div className="flex items-center gap-2 text-xs font-medium text-kulrang">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-diqqat" />
            <span>Hisobda chiqmayotgan kiyim</span>
          </div>
          <div className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight text-diqqat tabular-nums">
            <AnimatedNumber value={data.kpi.totalPripiskaUnits} />
            <span className="ml-1.5 text-sm font-normal text-kulrang-och">dona</span>
          </div>
        </div>
      </section>

      {/* 2. Priority Alert Row */}
      {topAlert && (
        <section className="sheet rounded-lg border-l-4 border-l-xavf px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] text-siyoh leading-relaxed flex-1 min-w-0">
            <span className="font-bold text-xavf mr-1.5">Diqqat:</span>
            {topAlert.messageUz}
          </p>
          <button
            type="button"
            onClick={() => handleFocusAlertOrder(topAlert.orderId)}
            className="min-h-[40px] px-4 py-2 rounded-md bg-brend hover:bg-brend-chuqur active:translate-y-px text-white text-xs font-semibold transition-[background-color,transform] duration-150 cursor-pointer shrink-0"
          >
            Hal qilish
          </button>
        </section>
      )}

      {/* 3. Master-Detail Workspace Sheet */}
      {data.orders.length === 0 ? (
        <section className="sheet rounded-lg p-10 text-center space-y-3">
          <h2 className="text-base font-bold text-siyoh">Hozircha faol buyurtma yo&apos;q</h2>
          <p className="text-xs text-kulrang max-w-md mx-auto leading-relaxed">
            Haqiqiy buyurtmalaringizni kiriting — tizim har bir liniyaning tikish tezligi, hisob
            balansi va kechikish xavfini avtomatik kuzatadi.
          </p>
          <button
            type="button"
            onClick={() => setModalMode("create")}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold cursor-pointer"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Birinchi buyurtmani qo&apos;shish</span>
          </button>
        </section>
      ) : (
        <section className="sheet rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-ip items-start">
          {/* Left: Clean Orders Ledger */}
          <div className="lg:col-span-5">
            <div className="px-4 py-3 border-b border-ip flex flex-wrap items-center justify-between gap-2 bg-osmon/60">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-siyoh">Buyurtmalar</h2>
                <button
                  type="button"
                  onClick={() => setModalMode("create")}
                  className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Buyurtma</span>
                </button>
              </div>
              <div className="flex items-center gap-1 text-xs">
                <button
                  type="button"
                  aria-pressed={!onlyRisky}
                  onClick={() => setOnlyRisky(false)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md font-semibold transition-colors duration-150 cursor-pointer ${
                    !onlyRisky
                      ? "bg-brend-och text-brend"
                      : "text-kulrang hover:text-siyoh hover:bg-mato"
                  }`}
                >
                  Hammasi ({data.orders.length})
                </button>
                <button
                  type="button"
                  aria-pressed={onlyRisky}
                  onClick={() => setOnlyRisky(true)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md font-semibold transition-colors duration-150 cursor-pointer ${
                    onlyRisky
                      ? "bg-brend-och text-brend"
                      : "text-kulrang hover:text-siyoh hover:bg-mato"
                  }`}
                >
                  Muammoli ({data.kpi.redCount + data.kpi.yellowCount})
                </button>
              </div>
            </div>

            {visibleOrders.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm text-kulrang">
                  Hamma buyurtmalar joyida, muammoli buyurtma qolmadi.
                </p>
                <button
                  type="button"
                  onClick={() => setOnlyRisky(false)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-brend cursor-pointer"
                >
                  Hammasini ko&apos;rish
                </button>
              </div>
            ) : (
              <div className="divide-y divide-ip">
                {visibleOrders.map((order) => {
                  const active = selectedOrder?.id === order.id;
                  return (
                    <button
                      key={order.id}
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => onSelectOrder(order.id)}
                      className={`w-full min-h-[56px] px-5 py-3 text-left transition-colors duration-150 cursor-pointer space-y-1.5 ${
                        active
                          ? "bg-brend-och/65 border-l-3 border-l-brend"
                          : "hover:bg-osmon/75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-semibold text-siyoh truncate">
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
                            <span className="text-xs font-semibold text-siyoh tabular-nums">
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
          </div>

          {/* Right: Order Decision Inspector */}
          {selectedOrder && (
            <div
              ref={panelRef}
              key={selectedOrder.id}
              className="lg:col-span-7 p-5 sm:p-6 space-y-5 scroll-mt-20 animate-panel-swap"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-ip">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[18px] font-bold tracking-tight text-siyoh truncate">
                    {selectedOrder.productName}
                  </h2>
                  <p className="text-xs text-kulrang mt-0.5 truncate">
                    <span translate="no" className="font-semibold text-siyoh">
                      {selectedOrder.id}
                    </span>{" "}
                    - {selectedOrder.lineId}, {selectedOrder.clientName}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusPill
                    status={simResult?.afterStatus ?? selectedOrder.status}
                    label={STATUS_UZ[simResult?.afterStatus ?? selectedOrder.status]}
                  />
                  <button
                    type="button"
                    onClick={() => setModalMode("edit")}
                    aria-label="Buyurtmani tahrirlash"
                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-medium text-siyoh cursor-pointer"
                  >
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5 text-kulrang" />
                    <span className="hidden sm:inline">Tahrirlash</span>
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteOrder(selectedOrder.id)}
                    className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                      confirmDeleteId === selectedOrder.id
                        ? "bg-xavf-och border-xavf-chegara text-xavf font-semibold"
                        : "bg-mato hover:bg-xavf-och border-ip text-kulrang hover:text-xavf"
                    }`}
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>
                      {confirmDeleteId === selectedOrder.id ? "Tasdiqlash?" : "O'chirish"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-[14px] text-siyoh leading-relaxed">
                  <span className="font-semibold text-kulrang mr-1.5">Holat:</span>
                  {selectedOrder.blockerReason || "Ish me'yorida ketmoqda, to'siq yo'q."}
                </p>
                <SeamTrack order={selectedOrder} variant="full" />
              </div>

              {selectedOrder.status !== "GREEN" ? (
                <div className="space-y-3.5 pt-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-kulrang-och">
                      Qanday hal qilamiz
                    </h3>
                    {simLoading && (
                      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brend" />
                    )}
                  </div>

                  <div className="border border-ip rounded-lg divide-y divide-ip overflow-hidden">
                    {scenarios.map((sc) => {
                      const active = activeScenarioId === sc.scenarioId;
                      return (
                        <button
                          key={sc.scenarioId}
                          type="button"
                          aria-pressed={active}
                          onClick={() => void handlePickScenario(sc)}
                          className={`w-full px-4 py-3 text-left transition-colors duration-150 cursor-pointer flex items-start gap-3 ${
                            active ? "bg-brend-och/60" : "bg-mato hover:bg-osmon/70"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-1 h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                              active ? "border-brend bg-brend" : "border-kulrang-och bg-mato"
                            }`}
                          >
                            {active && <span className="h-1.5 w-1.5 rounded-full bg-mato" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[14px] font-semibold text-siyoh">
                                {sc.titleUz}
                              </span>
                              <span
                                className={`text-xs font-bold tabular-nums shrink-0 ${
                                  sc.netBenefitUsd >= 0 ? "text-joyida" : "text-diqqat"
                                }`}
                              >
                                {sc.netBenefitUsd >= 0
                                  ? `+$${fmtNum(sc.netBenefitUsd)} foyda`
                                  : `-$${fmtNum(Math.abs(sc.netBenefitUsd))}`}
                              </span>
                            </div>
                            <p className="text-xs text-kulrang mt-1 leading-relaxed">
                              {sc.descriptionUz}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {simResult && (
                    <div className="rounded-lg bg-brend-och/65 border border-brend-chegara px-4 py-3 space-y-1.5 text-[13px]">
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-brend tabular-nums">
                        <span>
                          Kechikish: {simResult.beforeDelayDays} kundan {simResult.afterDelayDays}{" "}
                          kunga
                        </span>
                        <span>
                          Xavf: ${fmtNum(simResult.beforeMoneyAtRiskUsd)} dan $
                          {fmtNum(simResult.afterMoneyAtRiskUsd)} ga
                        </span>
                      </div>
                      <p className="text-siyoh leading-relaxed">
                        <span className="font-semibold">Tavsiya: </span>
                        {simResult.aiDecisionSummaryUz}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => void handleApply()}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-brend hover:bg-brend-chuqur active:translate-y-px text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-50"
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
                <div className="rounded-lg bg-joyida-och border border-joyida-chegara px-5 py-5 space-y-2">
                  <div className="text-sm font-semibold text-joyida">
                    Bu buyurtma vaqtida ketadi
                  </div>
                  <p className="text-xs text-siyoh">
                    Boshqa buyurtmani tanlang yoki sehdan yangi xabar kiriting.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenFloorTab}
                    className="min-h-[40px] mt-1 inline-flex items-center px-3.5 py-1.5 rounded-md bg-mato hover:bg-osmon border border-joyida-chegara text-xs font-semibold text-joyida transition-colors duration-150 cursor-pointer"
                  >
                    Seh xabarini ochish
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 4. Compact Divided Operational Ledger Strip */}
      <section className="sheet rounded-lg grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-ip">
        <div className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-bold text-kulrang">Bugungi xodimlar</h3>
          {data.skills.length === 0 ? (
            <div className="space-y-1.5 text-xs text-kulrang">
              <p>Hali xodim tarkibi kiritilmagan.</p>
              <button
                type="button"
                onClick={onOpenSettingsTab}
                className="font-semibold text-brend hover:underline cursor-pointer"
              >
                Sozlamalarda qo&apos;shish
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {data.skills.map((s) => (
                <div key={s.skillCode} className="flex items-center justify-between text-xs py-0.5">
                  <span className="text-siyoh">{s.skillLabelUz.split(" (")[0]}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      s.deficitCount > 0 ? "text-xavf" : "text-joyida"
                    }`}
                  >
                    {s.presentCount}/{s.requiredCount}
                    {s.deficitCount > 0 ? ` (-${s.deficitCount})` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-bold text-kulrang">Oylik kassasi (4 hafta)</h3>
          <div className="space-y-1.5">
            {data.cashflow30d.map((w) => (
              <div key={w.weekLabel} className="flex items-center justify-between text-xs py-0.5">
                <span className="text-siyoh">{w.weekLabel}</span>
                {w.isCashGap ? (
                  <span className="font-semibold text-xavf tabular-nums">
                    -{w.cashGapUzsMln.toFixed(1)} mln
                  </span>
                ) : (
                  <span className="font-medium text-joyida tabular-nums">Yetarli</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-kulrang">Hamkor sehlar</h3>
            <span className="text-[11px] font-semibold text-joyida">Yopiq</span>
          </div>
          {data.subcontractors.length === 0 ? (
            <div className="space-y-1.5 text-xs text-kulrang">
              <p>Hali hamkor seh kiritilmagan.</p>
              <button
                type="button"
                onClick={onOpenSettingsTab}
                className="font-semibold text-brend hover:underline cursor-pointer"
              >
                Sozlamalarda qo&apos;shish
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {data.subcontractors.map((p) => (
                <div
                  key={p.partnerId}
                  className="flex items-center justify-between gap-2 text-xs py-0.5"
                >
                  <span className="text-siyoh truncate">{p.name.split(" (")[0]}</span>
                  <span className="font-semibold text-brend tabular-nums shrink-0">
                    +{p.freeDailyCapacityQty}/kun
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {modalMode !== "closed" && (
        <OrderFormModal
          existingOrder={modalMode === "edit" ? selectedOrder : null}
          onClose={() => setModalMode("closed")}
          onCreate={handleCreateOrder}
          onUpdate={handleUpdateOrder}
        />
      )}
    </div>
  );
}
