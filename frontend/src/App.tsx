import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Presentation,
  RefreshCw,
  RotateCcw,
  Send,
} from "lucide-react";
import {
  downloadArtifact,
  fetchDashboard,
  fetchTelegramStatus,
  resetDemoState,
  submitBrigadirReport,
  triggerTelegramSync,
} from "./features/textile/api";
import { FloorReportView } from "./features/textile/components/brigadir/FloorReportView";
import { HomeView } from "./features/textile/components/overview/HomeView";
import type {
  DashboardData,
  DashboardViewState,
  IngestInputPayload,
  TelegramStatus,
  ToastNotice,
} from "./features/textile/types";

type SimpleTab = "control" | "floor";

function readInitialUrlState(): { tab: SimpleTab; orderId: string } {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab");
  const rawOrder = params.get("order")?.trim();
  return {
    tab: rawTab === "floor" || rawTab === "brigadir" ? "floor" : "control",
    orderId: rawOrder || "NMN-2401",
  };
}

export function App(): React.JSX.Element {
  const initialUrl = readInitialUrlState();
  const [tab, setTab] = useState<SimpleTab>(initialUrl.tab);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialUrl.orderId);
  const [viewState, setViewState] = useState<DashboardViewState>({ kind: "loading" });
  const [telegram, setTelegram] = useState<TelegramStatus>({
    configured: false,
    mode: "simulator-only",
    botUsername: null,
    botLink: null,
    pollingActive: false,
    managerChatCount: 0,
    hintUz: "",
  });
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [exportingKind, setExportingKind] = useState<"pitch-deck" | "report-pdf" | null>(null);
  const [syncingTelegram, setSyncingTelegram] = useState<boolean>(false);

  const lastReportIdRef = useRef<number>(0);
  const confirmResetTimerRef = useRef<number | null>(null);
  const urlOrderRef = useRef<string>(initialUrl.orderId);

  function pushToast(tone: ToastNotice["tone"], text: string): void {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }

  async function initLoad(): Promise<void> {
    setViewState({ kind: "loading" });
    try {
      const [dash, tg] = await Promise.all([fetchDashboard(), fetchTelegramStatus()]);
      lastReportIdRef.current = dash.recentReports[0]?.id ?? 0;
      setTelegram(tg);
      setViewState({ kind: "ready", data: dash });
      const hasUrlOrder = dash.orders.some((o) => o.id === urlOrderRef.current);
      if (!hasUrlOrder && dash.orders[0]) {
        setSelectedOrderId(dash.orders[0].id);
      }
    } catch (err) {
      setViewState({
        kind: "error",
        message: err instanceof Error ? err.message : "Serverga ulanib bo'lmadi",
      });
    }
  }

  useEffect(() => {
    void initLoad();
    return () => {
      if (confirmResetTimerRef.current !== null) {
        window.clearTimeout(confirmResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    params.set("order", selectedOrderId);
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [tab, selectedOrderId]);

  useEffect(() => {
    if (viewState.kind !== "ready") {
      return;
    }
    const timer = window.setInterval(() => {
      void Promise.all([fetchDashboard(), fetchTelegramStatus()])
        .then(([fresh, freshTg]) => {
          const newestId = fresh.recentReports[0]?.id ?? 0;
          if (newestId > lastReportIdRef.current) {
            lastReportIdRef.current = newestId;
            pushToast("info", "Telegramdan yangi xabar keldi");
          }
          setTelegram(freshTg);
          setViewState((curr) =>
            curr.kind === "ready" ? { kind: "ready", data: fresh } : curr
          );
        })
        .catch(() => {
          // Offline safe
        });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [viewState.kind]);

  async function handleIngest(input: IngestInputPayload): Promise<boolean> {
    if (viewState.kind !== "ready") {
      return false;
    }
    const prev = viewState.data;
    setViewState({ kind: "busy", data: prev });
    try {
      const res = await submitBrigadirReport(input);
      lastReportIdRef.current = res.dashboard.recentReports[0]?.id ?? lastReportIdRef.current;
      setViewState({ kind: "ready", data: res.dashboard });
      setSelectedOrderId(res.parsed.orderId);
      pushToast(
        res.alertCount > 0 ? "warning" : "success",
        res.alertCount > 0
          ? `${res.parsed.lineId}: hisobda farq aniqlandi`
          : "Hisobot bazaga yozildi"
      );
      return true;
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Xabar yuborilmadi");
      return false;
    }
  }

  async function handleSyncTelegram(): Promise<void> {
    setSyncingTelegram(true);
    try {
      const syncRes = await triggerTelegramSync();
      const [fresh, freshTg] = await Promise.all([fetchDashboard(), fetchTelegramStatus()]);
      lastReportIdRef.current = fresh.recentReports[0]?.id ?? lastReportIdRef.current;
      setTelegram(freshTg);
      setViewState({ kind: "ready", data: fresh });
      pushToast(
        syncRes.reportsIngested.length > 0 ? "success" : "info",
        syncRes.statusNoteUz
      );
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : "Bot tekshiruvida xatolik");
    } finally {
      setSyncingTelegram(false);
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    setViewState({ kind: "ready", data: fresh });
    setSelectedOrderId(orderId);
    pushToast("success", "Qaror qo'llandi, buyurtma yangilandi");
  }

  async function handleResetClick(): Promise<void> {
    if (viewState.kind === "loading" || viewState.kind === "error") {
      void initLoad();
      return;
    }
    if (!confirmReset) {
      setConfirmReset(true);
      if (confirmResetTimerRef.current !== null) {
        window.clearTimeout(confirmResetTimerRef.current);
      }
      confirmResetTimerRef.current = window.setTimeout(() => {
        setConfirmReset(false);
        confirmResetTimerRef.current = null;
      }, 4000);
      return;
    }

    if (confirmResetTimerRef.current !== null) {
      window.clearTimeout(confirmResetTimerRef.current);
      confirmResetTimerRef.current = null;
    }
    setConfirmReset(false);

    const prev = viewState.data;
    setViewState({ kind: "busy", data: prev });
    try {
      const fresh = await resetDemoState();
      lastReportIdRef.current = 0;
      setViewState({ kind: "ready", data: fresh });
      if (fresh.orders[0]) {
        setSelectedOrderId(fresh.orders[0].id);
      }
      pushToast("info", "Boshlang'ich holatga qaytarildi");
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Qaytarib bo'lmadi");
    }
  }

  async function handleExport(kind: "pitch-deck" | "report-pdf"): Promise<void> {
    if (exportingKind !== null) {
      return;
    }
    setExportingKind(kind);
    try {
      await downloadArtifact(kind);
      pushToast(
        "success",
        kind === "report-pdf" ? "PDF hisobot yuklab olindi" : "Taqdimot yuklab olindi"
      );
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : "Fayl yuklanmadi");
    } finally {
      setExportingKind(null);
    }
  }

  const busy = viewState.kind === "busy" || viewState.kind === "loading";
  const activeData =
    viewState.kind === "ready" || viewState.kind === "busy" ? viewState.data : null;

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#asosiy-qism"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-brend focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-white"
      >
        Asosiy qismga o'tish
      </a>

      {/* Simple Bright Sticky Header */}
      <header className="sticky top-0 z-30 bg-mato/90 backdrop-blur-md border-b border-ip shadow-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 sm:py-0 sm:min-h-[68px] flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-initial order-1">
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-gradient-to-br from-brend to-brend-indigo text-white flex items-center justify-center text-base font-bold shrink-0 shadow-sm"
            >
              T
            </span>
            <div className="min-w-0">
              <h1
                translate="no"
                className="text-[15px] sm:text-[16px] font-bold tracking-tight text-siyoh leading-tight truncate"
              >
                Tekstil Yordamchi
              </h1>
              <div className="text-[11.5px] font-medium text-kulrang truncate hidden sm:block">
                {activeData?.factoryName ?? "Namangan tikuv fabrikasi"}
              </div>
            </div>
          </div>

          {/* 2 Clean Simple Tabs */}
          <nav
            aria-label="Asosiy bo'limlar"
            className="order-3 w-full grid grid-cols-2 sm:order-2 sm:w-auto sm:inline-flex items-center rounded-xl bg-osmon-chuqur p-1 shrink-0 gap-1"
          >
            <button
              type="button"
              aria-current={tab === "control" ? "page" : undefined}
              onClick={() => setTab("control")}
              className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-bold transition-[background-color,color,box-shadow] duration-150 cursor-pointer ${
                tab === "control" ? "bg-mato text-brend shadow-sm" : "text-kulrang hover:text-siyoh"
              }`}
            >
              Boshqaruv
            </button>
            <button
              type="button"
              aria-current={tab === "floor" ? "page" : undefined}
              onClick={() => setTab("floor")}
              className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-bold transition-[background-color,color,box-shadow] duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === "floor" ? "bg-mato text-brend shadow-sm" : "text-kulrang hover:text-siyoh"
              }`}
            >
              <span>Seh xabari</span>
              {activeData && activeData.recentReports.length > 0 && (
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brend" />
              )}
            </button>
          </nav>

          {/* Bot & Reset */}
          <div className="order-2 sm:order-3 flex items-center justify-end gap-2 shrink-0">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] sm:min-h-[38px] hidden min-[460px]:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-joyida-och hover:bg-joyida-chegara/50 border border-joyida-chegara active:scale-[0.98] text-joyida text-xs font-bold transition-colors duration-150"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-joyida animate-live-dot"
                />
                <Send aria-hidden="true" className="h-3.5 w-3.5" />
                <span translate="no">@{telegram.botUsername}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleResetClick()}
              disabled={busy}
              className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl active:scale-[0.98] border text-xs font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                confirmReset
                  ? "bg-diqqat-och border-diqqat-chegara text-diqqat"
                  : "bg-mato hover:bg-osmon border-ip text-siyoh"
              }`}
            >
              <RotateCcw
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`}
              />
              <span>{confirmReset ? "Tasdiqlaysizmi?" : "Boshidan"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="asosiy-qism"
        tabIndex={-1}
        className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 scroll-mt-20 outline-none"
      >
        {viewState.kind === "loading" && (
          <div className="bright-card rounded-2xl py-24 flex items-center justify-center gap-3 text-sm font-semibold text-kulrang">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-brend" />
            <span>Yuklanmoqda…</span>
          </div>
        )}

        {viewState.kind === "error" && (
          <div className="bright-card rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-xavf">
              <AlertCircle aria-hidden="true" className="h-4 w-4" />
              <span>{viewState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void initLoad()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brend hover:bg-brend-chuqur text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Qayta urinish</span>
            </button>
          </div>
        )}

        {activeData && tab === "control" && (
          <HomeView
            data={activeData}
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            onDecisionApplied={handleDecisionApplied}
            onOpenFloorTab={() => setTab("floor")}
            onNotice={pushToast}
          />
        )}

        {activeData && tab === "floor" && (
          <FloorReportView
            data={activeData}
            telegram={telegram}
            busy={busy}
            syncingTelegram={syncingTelegram}
            onSendIngest={handleIngest}
            onSyncTelegram={handleSyncTelegram}
            onOpenOrder={(orderId) => {
              setSelectedOrderId(orderId);
              setTab("control");
            }}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 border-t border-ip flex flex-wrap items-center justify-between gap-3 text-xs text-kulrang">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-joyida" aria-hidden="true" />
          <span className="font-bold text-siyoh">Tekstil Yordamchi</span>
          <span>(Internetsiz ham ishlaydi)</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("report-pdf")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-mato hover:bg-brend-och border border-ip text-siyoh font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "report-pdf" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-brend" />
            ) : (
              <FileText aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
            )}
            <span>{exportingKind === "report-pdf" ? "Tayyorlanmoqda…" : "PDF hisobot"}</span>
          </button>

          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("pitch-deck")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-mato hover:bg-brend-och border border-ip text-siyoh font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "pitch-deck" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-brend" />
            ) : (
              <Presentation aria-hidden="true" className="h-3.5 w-3.5 text-brend-indigo" />
            )}
            <span>
              {exportingKind === "pitch-deck" ? "Tayyorlanmoqda…" : "Taqdimot (PPTX)"}
            </span>
          </button>
        </div>
      </footer>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 sm:max-w-sm rounded-xl border px-4 py-3 text-xs font-bold flex items-center gap-2.5 shadow-lg animate-toast-in ${
            toast.tone === "warning"
              ? "bg-diqqat-och border-diqqat-chegara text-diqqat"
              : toast.tone === "success"
                ? "bg-joyida-och border-joyida-chegara text-joyida"
                : "bg-mato border-brend-chegara text-siyoh"
          }`}
        >
          {toast.tone === "warning" ? (
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-joyida" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;
