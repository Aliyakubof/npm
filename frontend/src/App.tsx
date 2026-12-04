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
} from "./features/textile/api";
import { FloorReportView } from "./features/textile/components/brigadir/FloorReportView";
import { FactoryView } from "./features/textile/components/overview/FactoryView";
import type {
  DashboardData,
  DashboardViewState,
  IngestInputPayload,
  TelegramStatus,
  ToastNotice,
} from "./features/textile/types";

type SimpleTab = "factory" | "floor";

function readInitialUrlState(): { tab: SimpleTab; orderId: string } {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab");
  const rawOrder = params.get("order")?.trim();
  return {
    tab: rawTab === "floor" ? "floor" : "factory",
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

  // Keep URL query parameters in sync with active tab and selected order
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    params.set("order", selectedOrderId);
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [tab, selectedOrderId]);

  // Quiet 4-second live sync so @Textile_1_bot phone messages and manager status stay fresh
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
            pushToast("info", "Telegram botdan yangi hisobot keldi");
          }
          setTelegram(freshTg);
          setViewState((curr) =>
            curr.kind === "ready" ? { kind: "ready", data: fresh } : curr
          );
        })
        .catch(() => {
          // Stay calm offline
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
          : "Hisobot yozib olindi"
      );
      return true;
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Hisobot yuborilmadi");
      return false;
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    setViewState({ kind: "ready", data: fresh });
    setSelectedOrderId(orderId);
    pushToast("success", "Qaror qo'llandi, buyurtma holati yangilandi");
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
      pushToast("warning", err instanceof Error ? err.message : "Boshlang'ich holatga qaytarilmadi");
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
        kind === "report-pdf" ? "PDF hisobot yuklab olindi" : "10 slaydli taqdimot yuklab olindi"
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
    <div className="min-h-screen bg-paxta text-siyoh flex flex-col">
      <a
        href="#asosiy-qism"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-indigo focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white"
      >
        Asosiy qismga o'tish
      </a>

      {/* Chok Minimal Header */}
      <header className="sticky top-0 z-30 bg-paxta/92 backdrop-blur-md border-b border-ip">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 sm:py-0 sm:min-h-16 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-initial order-1">
            <span
              aria-hidden="true"
              className="h-8 w-8 rounded-xl bg-indigo text-white flex items-center justify-center text-sm font-semibold shrink-0 shadow-xs"
            >
              T
            </span>
            <div className="min-w-0">
              <h1
                translate="no"
                className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-siyoh leading-tight truncate"
              >
                Tekstil Yordamchi
              </h1>
              <div className="text-[11.5px] text-kulrang truncate hidden sm:block">
                {activeData?.factoryName ?? "Namangan fabrikasi"}
              </div>
            </div>
          </div>

          {/* 2-Tab Pill Switcher (Full width on row 2 for mobile, inline center on sm+) */}
          <nav
            aria-label="Asosiy bo'limlar"
            className="order-3 w-full grid grid-cols-2 sm:order-2 sm:w-auto sm:inline-flex items-center rounded-xl bg-paxta-tiniq p-1 shrink-0"
          >
            <button
              type="button"
              aria-current={tab === "factory" ? "page" : undefined}
              onClick={() => setTab("factory")}
              className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-medium transition-colors duration-150 cursor-pointer text-center ${
                tab === "factory"
                  ? "bg-mato text-siyoh shadow-xs"
                  : "text-kulrang hover:text-siyoh"
              }`}
            >
              Fabrika
            </button>
            <button
              type="button"
              aria-current={tab === "floor" ? "page" : undefined}
              onClick={() => setTab("floor")}
              className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-medium transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === "floor"
                  ? "bg-mato text-siyoh shadow-xs"
                  : "text-kulrang hover:text-siyoh"
              }`}
            >
              <span>Sexdan xabar</span>
              {activeData && activeData.recentReports.length > 0 && (
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-indigo" />
              )}
            </button>
          </nav>

          {/* Utilities */}
          <div className="order-2 sm:order-3 flex items-center justify-end gap-2 shrink-0">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] sm:min-h-[38px] hidden min-[460px]:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-och hover:bg-indigo-chegara/50 active:scale-[0.98] text-indigo text-xs font-semibold transition-colors duration-150"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-indigo animate-live-dot"
                />
                <Send aria-hidden="true" className="h-3.5 w-3.5" />
                <span translate="no">@{telegram.botUsername}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleResetClick()}
              disabled={busy}
              title="Boshlang'ich holatga qaytarish"
              className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl active:scale-[0.98] border text-xs font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                confirmReset
                  ? "bg-diqqat-och border-diqqat-chegara text-diqqat"
                  : "bg-mato hover:bg-paxta border-ip text-kulrang hover:text-siyoh"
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

      {/* Spacious Centered Workspace */}
      <main
        id="asosiy-qism"
        tabIndex={-1}
        className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 scroll-mt-20 outline-none"
      >
        {viewState.kind === "loading" && (
          <div className="surface-card rounded-2xl py-20 flex items-center justify-center gap-2.5 text-sm text-kulrang">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-indigo" />
            <span>Yuklanmoqda…</span>
          </div>
        )}

        {viewState.kind === "error" && (
          <div className="surface-card rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-xavf">
              <AlertCircle aria-hidden="true" className="h-4 w-4" />
              <span>{viewState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void initLoad()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo hover:bg-indigo-chuqur text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Qayta urinish</span>
            </button>
          </div>
        )}

        {activeData && tab === "factory" && (
          <FactoryView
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
            onSendIngest={handleIngest}
            onOpenOrder={(orderId) => {
              setSelectedOrderId(orderId);
              setTab("factory");
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 border-t border-ip flex flex-wrap items-center justify-between gap-3 text-xs text-kulrang">
        <span>Tekstil Yordamchi. Internet uzilsa ham ishlaydi</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("report-pdf")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-1 hover:text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "report-pdf" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-indigo" />
            ) : (
              <FileText aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>{exportingKind === "report-pdf" ? "Tayyorlanmoqda…" : "PDF hisobot"}</span>
          </button>
          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("pitch-deck")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-1 hover:text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "pitch-deck" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-indigo" />
            ) : (
              <Presentation aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>
              {exportingKind === "pitch-deck" ? "Tayyorlanmoqda…" : "Taqdimot (PPTX)"}
            </span>
          </button>
        </div>
      </footer>

      {/* Safe-Area Spring-Animated Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 sm:max-w-sm rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2.5 shadow-md animate-toast-in ${
            toast.tone === "warning"
              ? "bg-diqqat-och border-diqqat-chegara text-diqqat"
              : toast.tone === "success"
                ? "bg-joyida-och border-joyida-chegara text-joyida"
                : "bg-mato border-ip text-siyoh"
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
