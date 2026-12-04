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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brend focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Asosiy qismga o'tish
      </a>

      {/* Clean Architectural Product Header */}
      <header className="sticky top-0 z-30 bg-mato border-b border-ip">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-x-4">
          <div className="flex items-center gap-2.5 min-w-0 py-3 order-1">
            <span
              aria-hidden="true"
              className="h-7 w-7 rounded-md bg-brend text-white flex items-center justify-center shrink-0"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M2.5 5h11v1.8H9.1V13H6.9V6.8H2.5V5z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <h1
                translate="no"
                className="text-[15px] font-bold tracking-tight text-siyoh leading-none truncate"
              >
                Tekstil Yordamchi
              </h1>
              <div className="text-[11px] text-kulrang mt-0.5 truncate hidden sm:block">
                {activeData?.factoryName ?? "Namangan tikuv fabrikasi"}
              </div>
            </div>
          </div>

          {/* Crisp Underline Navigation Tabs */}
          <nav
            aria-label="Asosiy bo'limlar"
            className="order-3 w-full grid grid-cols-2 sm:order-2 sm:w-auto sm:flex items-center gap-1 sm:gap-5 border-t sm:border-t-0 border-ip"
          >
            <button
              type="button"
              aria-current={tab === "control" ? "page" : undefined}
              onClick={() => setTab("control")}
              className={`min-h-[44px] sm:h-[58px] px-2 text-xs sm:text-[13.5px] font-semibold border-b-2 transition-colors duration-150 cursor-pointer ${
                tab === "control"
                  ? "border-brend text-brend"
                  : "border-transparent text-kulrang hover:text-siyoh"
              }`}
            >
              Boshqaruv
            </button>
            <button
              type="button"
              aria-current={tab === "floor" ? "page" : undefined}
              onClick={() => setTab("floor")}
              className={`min-h-[44px] sm:h-[58px] px-2 text-xs sm:text-[13.5px] font-semibold border-b-2 transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === "floor"
                  ? "border-brend text-brend"
                  : "border-transparent text-kulrang hover:text-siyoh"
              }`}
            >
              <span>Seh xabari</span>
              {activeData && activeData.recentReports.length > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-brend-och text-brend text-[11px] font-bold tabular-nums">
                  {activeData.recentReports.length}
                </span>
              )}
            </button>
          </nav>

          {/* Compact Utilities */}
          <div className="order-2 sm:order-3 flex items-center justify-end gap-2 shrink-0 py-2">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="min-h-[38px] hidden min-[460px]:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-ip hover:bg-osmon text-siyoh text-xs font-medium transition-colors duration-150"
              >
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-joyida" />
                <Send aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
                <span translate="no">@{telegram.botUsername}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleResetClick()}
              disabled={busy}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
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
        className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 scroll-mt-20 outline-none"
      >
        {viewState.kind === "loading" && (
          <div className="sheet rounded-lg py-24 flex items-center justify-center gap-3 text-sm font-medium text-kulrang">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brend" />
            <span>Yuklanmoqda…</span>
          </div>
        )}

        {viewState.kind === "error" && (
          <div className="sheet rounded-lg py-16 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-xavf">
              <AlertCircle aria-hidden="true" className="h-4 w-4" />
              <span>{viewState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void initLoad()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold cursor-pointer"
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
        <span>Tekstil Yordamchi (Internetsiz ham ishlaydi)</span>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("report-pdf")}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-mato hover:bg-osmon border border-ip text-siyoh font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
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
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-mato hover:bg-osmon border border-ip text-siyoh font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "pitch-deck" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-brend" />
            ) : (
              <Presentation aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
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
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 sm:max-w-sm rounded-lg border px-4 py-3 text-xs font-semibold flex items-center gap-2.5 shadow-md animate-toast-in ${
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
