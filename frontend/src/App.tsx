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

export function App(): React.JSX.Element {
  const [tab, setTab] = useState<SimpleTab>("factory");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("NMN-2401");
  const [viewState, setViewState] = useState<DashboardViewState>({ kind: "loading" });
  const [telegram, setTelegram] = useState<TelegramStatus>({
    configured: false,
    mode: "simulator-only",
    botUsername: null,
    botLink: null,
    pollingActive: false,
    hintUz: "",
  });
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const lastReportIdRef = useRef<number>(0);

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
      if (dash.orders[0]) {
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
  }, []);

  // Quiet 4-second live sync so @Textile_1_bot phone messages appear automatically
  useEffect(() => {
    if (viewState.kind !== "ready") {
      return;
    }
    const timer = window.setInterval(() => {
      void fetchDashboard()
        .then((fresh) => {
          const newestId = fresh.recentReports[0]?.id ?? 0;
          if (newestId > lastReportIdRef.current) {
            lastReportIdRef.current = newestId;
            pushToast("info", "Telegram botdan yangi hisobot keldi");
          }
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

  async function handleIngest(input: IngestInputPayload): Promise<void> {
    if (viewState.kind !== "ready") {
      return;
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
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Hisobot yuborilmadi");
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    setViewState({ kind: "ready", data: fresh });
    setSelectedOrderId(orderId);
    pushToast("success", "Qaror qo'llandi, buyurtma holati yangilandi");
  }

  async function handleReset(): Promise<void> {
    if (viewState.kind === "loading" || viewState.kind === "error") {
      void initLoad();
      return;
    }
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
    } catch {
      setViewState({ kind: "ready", data: prev });
    }
  }

  async function handleExport(kind: "pitch-deck" | "report-pdf"): Promise<void> {
    try {
      await downloadArtifact(kind);
      pushToast(
        "success",
        kind === "report-pdf" ? "PDF hisobot yuklab olindi" : "10 slaydli taqdimot yuklab olindi"
      );
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : "Fayl yuklanmadi");
    }
  }

  const busy = viewState.kind === "busy" || viewState.kind === "loading";
  const activeData =
    viewState.kind === "ready" || viewState.kind === "busy" ? viewState.data : null;

  return (
    <div className="min-h-screen bg-paxta text-siyoh flex flex-col">
      {/* Chok Minimal Header */}
      <header className="sticky top-0 z-30 bg-paxta/92 backdrop-blur-md border-b border-ip">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 sm:py-0 sm:min-h-16 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-indigo text-white flex items-center justify-center text-sm font-semibold shrink-0 shadow-xs">
              T
            </span>
            <div className="min-w-0">
              <div className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-siyoh leading-tight truncate">
                Tekstil Yordamchi
              </div>
              <div className="text-[11.5px] text-kulrang truncate hidden sm:block">
                {activeData?.factoryName ?? "Namangan fabrikasi"}
              </div>
            </div>
          </div>

          {/* 2-Tab Pill Switcher */}
          <nav
            aria-label="Asosiy bo'limlar"
            className="inline-flex items-center rounded-xl bg-paxta-tiniq p-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => setTab("factory")}
              className={`min-h-[38px] sm:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-medium transition-colors duration-150 cursor-pointer ${
                tab === "factory"
                  ? "bg-mato text-siyoh shadow-xs"
                  : "text-kulrang hover:text-siyoh"
              }`}
            >
              Fabrika
            </button>
            <button
              type="button"
              onClick={() => setTab("floor")}
              className={`min-h-[38px] sm:min-h-[36px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-[13.5px] font-medium transition-colors duration-150 cursor-pointer inline-flex items-center gap-1.5 ${
                tab === "floor"
                  ? "bg-mato text-siyoh shadow-xs"
                  : "text-kulrang hover:text-siyoh"
              }`}
            >
              <span>Sexdan xabar</span>
              {activeData && activeData.recentReports.length > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo" />
              )}
            </button>
          </nav>

          {/* Utilities (wraps cleanly under row 1 on <640px) */}
          <div className="w-full sm:w-auto flex items-center justify-end gap-2 shrink-0">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-och hover:bg-indigo-chegara/50 active:scale-[0.98] text-indigo text-xs font-semibold transition-colors duration-150"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-indigo animate-live-dot" />
                <Send className="h-3.5 w-3.5" />
                <span>@{telegram.botUsername}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={busy}
              title="Boshlang'ich holatga qaytarish"
              className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-mato hover:bg-paxta active:scale-[0.98] border border-ip text-xs font-medium text-kulrang hover:text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              <span>Boshidan</span>
            </button>
          </div>
        </div>
      </header>

      {/* Spacious Centered Workspace */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {viewState.kind === "loading" && (
          <div className="surface-card rounded-2xl py-20 flex items-center justify-center gap-2.5 text-sm text-kulrang">
            <Loader2 className="h-4 w-4 animate-spin text-indigo" />
            <span>Yuklanmoqda...</span>
          </div>
        )}

        {viewState.kind === "error" && (
          <div className="surface-card rounded-2xl py-16 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-xavf">
              <AlertCircle className="h-4 w-4" />
              <span>{viewState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void initLoad()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo hover:bg-indigo-chuqur text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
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
            onClick={() => void handleExport("report-pdf")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-1 hover:text-siyoh transition-colors duration-150 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF hisobot</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExport("pitch-deck")}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-1 hover:text-siyoh transition-colors duration-150 cursor-pointer"
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Taqdimot (PPTX)</span>
          </button>
        </div>
      </footer>

      {/* Spring-Animated Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2.5 shadow-md animate-toast-in ${
            toast.tone === "warning"
              ? "bg-diqqat-och border-diqqat-chegara text-diqqat"
              : toast.tone === "success"
                ? "bg-joyida-och border-joyida-chegara text-joyida"
                : "bg-mato border-ip text-siyoh"
          }`}
        >
          {toast.tone === "warning" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-joyida" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;
