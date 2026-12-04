import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import {
  downloadArtifact,
  fetchDashboard,
  fetchTelegramStatus,
  resetDemoState,
  submitBrigadirReport,
} from "./features/textile/api";
import { BrigadirPage } from "./features/textile/components/brigadir/BrigadirPage";
import { ClusterPage } from "./features/textile/components/cluster/ClusterPage";
import { Sidebar } from "./features/textile/components/layout/Sidebar";
import { TopBar } from "./features/textile/components/layout/TopBar";
import { OrdersPage } from "./features/textile/components/orders/OrdersPage";
import { OverviewPage } from "./features/textile/components/overview/OverviewPage";
import { DICT } from "./features/textile/i18n";
import { getCanonicalPath, resolvePageFromPath } from "./features/textile/router";
import type {
  DashboardData,
  DashboardViewState,
  IngestInputPayload,
  LanguageCode,
  PageId,
  TelegramStatus,
  ToastNotice,
} from "./features/textile/types";

const LANG_KEY = "tekstil_minimal_lang";

function getInitialLang(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === "uz" || saved === "ru" || saved === "en") {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "uz";
}

export function App(): React.JSX.Element {
  const [lang, setLang] = useState<LanguageCode>(getInitialLang);
  const [activePage, setActivePage] = useState<PageId>(() =>
    resolvePageFromPath(window.location.pathname)
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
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

  const t = DICT[lang];

  function pushToast(tone: ToastNotice["tone"], text: string): void {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // URL routing sync
  useEffect(() => {
    const initial = resolvePageFromPath(window.location.pathname);
    const canonical = getCanonicalPath(initial);
    if (window.location.pathname !== canonical) {
      window.history.replaceState(null, "", canonical);
    }
    function onPop(): void {
      setActivePage(resolvePageFromPath(window.location.pathname));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keyboard shortcuts (1-4 switch sections when not typing)
  useEffect(() => {
    const map: Record<string, PageId> = {
      "1": "overview",
      "2": "orders",
      "3": "brigadir",
      "4": "cluster",
    };
    function onKey(e: KeyboardEvent): void {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const next = map[e.key];
      if (next) {
        handleNavigate(next);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      const message = err instanceof Error ? err.message : "Ma'lumot yuklanmadi";
      setViewState({ kind: "error", message });
    }
  }

  useEffect(() => {
    void initLoad();
  }, []);

  // Quiet 4-second live sync so phone @Textile_1_bot updates appear automatically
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
            pushToast("info", t.toasts.newTelegramArrived);
          }
          setViewState((curr) =>
            curr.kind === "ready" ? { kind: "ready", data: fresh } : curr
          );
        })
        .catch(() => {
          // Stay calm if temporarily offline
        });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [viewState.kind, t.toasts.newTelegramArrived]);

  function handleLanguageChange(nextLang: LanguageCode): void {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // Ignore storage error
    }
  }

  function handleNavigate(page: PageId, orderId?: string): void {
    const canonical = getCanonicalPath(page);
    if (window.location.pathname !== canonical) {
      window.history.pushState(null, "", canonical);
    }
    setActivePage(page);
    if (orderId) {
      setSelectedOrderId(orderId);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
          ? `${res.parsed.orderId}: ${res.parsed.summaryUz}`
          : t.toasts.reportAccepted
      );
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Hisobot yuborilmadi");
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    setViewState({ kind: "ready", data: fresh });
    setSelectedOrderId(orderId);
    pushToast("success", t.toasts.decisionApplied);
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
      pushToast("info", t.toasts.resetDone);
    } catch {
      setViewState({ kind: "ready", data: prev });
    }
  }

  async function handleDownload(kind: "pitch-deck" | "report-pdf"): Promise<void> {
    try {
      await downloadArtifact(kind);
      pushToast("success", kind === "report-pdf" ? t.toasts.exportedPdf : t.toasts.exportedPptx);
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : "Yuklab olib bo'lmadi");
    }
  }

  const busy = viewState.kind === "busy" || viewState.kind === "loading";
  const activeData =
    viewState.kind === "ready" || viewState.kind === "busy" ? viewState.data : null;

  return (
    <div className="min-h-screen w-full flex items-start bg-[#FAFAFA]">
      <Sidebar
        activePage={activePage}
        t={t}
        redOrdersCount={activeData?.kpi.redCount ?? 0}
        telegram={telegram}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onSelectPage={(p) => handleNavigate(p)}
        onCloseMobile={() => setMobileOpen(false)}
        onDownload={(kind) => void handleDownload(kind)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activePage={activePage}
          lang={lang}
          t={t}
          busy={busy}
          liveApiReady={Boolean(activeData?.runtime.liveApiConfigured)}
          onLanguageChange={handleLanguageChange}
          onResetDemo={() => void handleReset()}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 min-w-0 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-6">
          {viewState.kind === "loading" && (
            <div className="surface-card rounded-xl py-16 flex items-center justify-center gap-2.5 text-sm text-[#5A6070]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0F5132]" />
              <span>{t.loading}</span>
            </div>
          )}

          {viewState.kind === "error" && (
            <div className="surface-card rounded-xl py-14 flex flex-col items-center justify-center gap-3 text-center px-6">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#B42318]">
                <AlertCircle className="h-4 w-4" />
                <span>{viewState.message}</span>
              </div>
              <button
                type="button"
                onClick={() => void initLoad()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5132] text-white text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.retry}</span>
              </button>
            </div>
          )}

          {activeData && activePage === "overview" && (
            <OverviewPage t={t} data={activeData} onNavigate={handleNavigate} />
          )}

          {activeData && activePage === "orders" && (
            <OrdersPage
              t={t}
              data={activeData}
              selectedOrderId={selectedOrderId}
              onSelectOrder={setSelectedOrderId}
              onDecisionApplied={handleDecisionApplied}
            />
          )}

          {activeData && activePage === "brigadir" && (
            <BrigadirPage
              t={t}
              data={activeData}
              telegram={telegram}
              busy={busy}
              onSendIngest={handleIngest}
              onNavigate={handleNavigate}
            />
          )}

          {activeData && activePage === "cluster" && (
            <ClusterPage t={t} data={activeData} />
          )}
        </main>
      </div>

      {/* Subtle Minimalist Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2.5 shadow-sm ${
            toast.tone === "warning"
              ? "bg-[#FFFAEB] border-[#FEDF89] text-[#7A2E0E]"
              : toast.tone === "success"
                ? "bg-[#EEF7F2] border-[#CBEAD9] text-[#0F5132]"
                : "bg-white border-[#E8E8EC] text-[#111318]"
          }`}
        >
          {toast.tone === "warning" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F5132]" />
          )}
          <span className="leading-snug">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;
