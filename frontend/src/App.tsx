import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  HelpCircle,
  Loader2,
  LogOut,
  Presentation,
  RefreshCw,
  Send,
} from "lucide-react";
import { TourOverlay } from "./components/tour/TourOverlay";
import { useLanguage } from "./context/LanguageContext";
import { useTour } from "./context/TourContext";
import { fetchAuthMe, logoutManager } from "./features/auth/api";
import { LoginView } from "./features/auth/components/LoginView";
import type { AuthStatus, AuthViewState } from "./features/auth/types";
import {
  downloadArtifact,
  fetchDashboard,
  fetchTelegramStatus,
  submitBrigadirReport,
  triggerTelegramSync,
} from "./features/textile/api";
import { FloorReportView } from "./features/textile/components/brigadir/FloorReportView";
import { HomeView } from "./features/textile/components/overview/HomeView";
import { OpportunitiesView } from "./features/opportunities/components/OpportunitiesView";
import { PublicApplyView } from "./features/opportunities/components/PublicApplyView";
import type {
  DashboardData,
  DashboardViewState,
  IngestInputPayload,
  TelegramStatus,
  ToastNotice,
} from "./features/textile/types";
import type { Lang } from "./i18n/translations";

type SimpleTab = "control" | "floor" | "opportunities";

const LANG_OPTIONS: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "uz", label: "UZ" },
  { code: "ru", label: "RU" },
  { code: "en", label: "EN" },
];

function readInitialUrlState(): { tab: SimpleTab; orderId: string } {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab");
  const rawOrder = params.get("order")?.trim();
  return {
    tab:
      rawTab === "opportunities"
        ? "opportunities"
        : rawTab === "floor" || rawTab === "brigadir"
          ? "floor"
          : "control",
    orderId: rawOrder || "NMN-2401",
  };
}

export function App(): React.JSX.Element {
  const isPublicApply =
    window.location.pathname === "/apply" ||
    window.location.pathname.startsWith("/apply/");
  if (isPublicApply) {
    return <PublicApplyView />;
  }
  return <ManagerDashboardShell />;
}

function ManagerDashboardShell(): React.JSX.Element {
  const { lang, setLang, t, tr } = useLanguage();
  const {
    isOpen: tourOpen,
    startIfFirstVisit,
    replayTour,
    resetActiveSession,
  } = useTour();
  const initialUrl = readInitialUrlState();
  const [authState, setAuthState] = useState<AuthViewState>({ kind: "loading" });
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
  const [exportingKind, setExportingKind] = useState<"pitch-deck" | "report-pdf" | null>(null);
  const [syncingTelegram, setSyncingTelegram] = useState<boolean>(false);

  const lastReportIdRef = useRef<number>(0);
  const urlOrderRef = useRef<string>(initialUrl.orderId);
  const tRef = useRef(t);
  tRef.current = t;
  const trRef = useRef(tr);
  trRef.current = tr;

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
      const [dash, tg] = await Promise.all([
        fetchDashboard(),
        fetchTelegramStatus(),
      ]);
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
        message: err instanceof Error ? err.message : tRef.current.connectError,
      });
    }
  }

  async function refreshDashboardSilently(): Promise<void> {
    try {
      const [fresh, freshTg] = await Promise.all([fetchDashboard(), fetchTelegramStatus()]);
      lastReportIdRef.current = fresh.recentReports[0]?.id ?? lastReportIdRef.current;
      setTelegram(freshTg);
      setViewState({ kind: "ready", data: fresh });
    } catch {
      // Keep current dashboard snapshot if background refresh fails
    }
  }

  useEffect(() => {
    let active = true;
    void fetchAuthMe()
      .then((status) => {
        if (!active) {
          return;
        }
        if (status.authenticated && status.user) {
          setAuthState({ kind: "authenticated", status, user: status.user });
        } else {
          setAuthState({ kind: "unauthenticated", status });
        }
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setAuthState({
          kind: "unauthenticated",
          status: {
            authenticated: false,
            authConfigured: true,
            backendUnavailable: true,
            user: null,
            botUsername: null,
            botLink: null,
            publicUrl: null,
          },
        });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authState.kind === "authenticated") {
      void initLoad();
    }
  }, [authState.kind]);

  const dashboardReady =
    viewState.kind === "ready" || viewState.kind === "busy";

  useEffect(() => {
    if (authState.kind !== "authenticated") {
      return;
    }
    if (tab !== "opportunities" && !dashboardReady) {
      return;
    }
    startIfFirstVisit(tab);
  }, [authState.kind, tab, dashboardReady, startIfFirstVisit]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    params.set("order", selectedOrderId);
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [tab, selectedOrderId]);

  useEffect(() => {
    if (authState.kind !== "authenticated" || viewState.kind !== "ready") {
      return;
    }
    const timer = window.setInterval(() => {
      void Promise.all([fetchDashboard(), fetchTelegramStatus()])
        .then(([fresh, freshTg]) => {
          const newestId = fresh.recentReports[0]?.id ?? 0;
          if (newestId > lastReportIdRef.current) {
            lastReportIdRef.current = newestId;
            pushToast("info", tRef.current.toasts.telegramNew);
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
  }, [authState.kind, viewState.kind]);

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
          ? t.toasts.discrepancyFound(tr(res.parsed.lineId))
          : t.toasts.reportSaved
      );
      return true;
    } catch (err) {
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : t.toasts.reportFailed);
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
        trRef.current(syncRes.statusNoteUz)
      );
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : t.toasts.botCheckError);
    } finally {
      setSyncingTelegram(false);
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    setViewState({ kind: "ready", data: fresh });
    setSelectedOrderId(orderId);
    pushToast("success", t.toasts.decisionApplied);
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
        kind === "report-pdf" ? t.toasts.pdfDownloaded : t.toasts.pptxDownloaded
      );
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : t.toasts.exportFailed);
    } finally {
      setExportingKind(null);
    }
  }

  function handleSelectTab(nextTab: SimpleTab): void {
    if (nextTab === tab) {
      return;
    }
    resetActiveSession();
    setTab(nextTab);
  }

  function handleAuthenticated(next: AuthStatus): void {
    if (next.authenticated && next.user) {
      setAuthState({ kind: "authenticated", status: next, user: next.user });
    }
  }

  async function handleLogout(): Promise<void> {
    try {
      const next = await logoutManager();
      resetActiveSession();
      setAuthState({ kind: "unauthenticated", status: next });
      setViewState({ kind: "loading" });
    } catch (err) {
      pushToast("warning", err instanceof Error ? err.message : t.auth.logoutBtn);
    }
  }

  if (authState.kind === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-osmon">
        <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-[#10B981]" />
      </div>
    );
  }

  if (authState.kind === "unauthenticated") {
    return <LoginView status={authState.status} onAuthenticated={handleAuthenticated} />;
  }

  const busy = viewState.kind === "busy" || viewState.kind === "loading";
  const activeData =
    viewState.kind === "ready" || viewState.kind === "busy" ? viewState.data : null;

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#asosiy-qism"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#10B981] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        {t.skipToMain}
      </a>

      {/* Clean Architectural Product Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-2.5 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-4">
          <div className="order-1 flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            <img
              src="/logo.png?v=2"
              alt={t.appName}
              width={40}
              height={40}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-[#E2E8F0] bg-white object-contain p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-[15px] font-semibold tracking-tight text-[#0F172A] leading-tight truncate">
                {t.appName}
              </h1>
            </div>
          </div>

          {/* Crisp Segmented Navigation Tabs */}
          <nav
            aria-label="Navigation"
            className="order-3 lg:order-2 w-full lg:w-auto bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] flex items-center gap-1 lg:shrink-0 overflow-x-auto"
          >
            <button
              type="button"
              aria-current={tab === "control" ? "page" : undefined}
              onClick={() => handleSelectTab("control")}
              className={`flex-auto lg:flex-none font-medium rounded-lg px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors duration-150 cursor-pointer ${tab === "control"
                ? "bg-[#10B981] text-white shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
                }`}
            >
              {t.tabs.control}
            </button>
            <button
              type="button"
              aria-current={tab === "floor" ? "page" : undefined}
              onClick={() => handleSelectTab("floor")}
              className={`flex-auto lg:flex-none font-medium rounded-lg px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 ${tab === "floor"
                ? "bg-[#10B981] text-white shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
                }`}
            >
              <span>{t.tabs.floor}</span>
              <span
                className={`min-w-[20px] text-center px-1.5 py-0.5 rounded text-[11px] font-medium tabular-nums ${tab === "floor"
                  ? "bg-white/20 text-white"
                  : "bg-[#E2E8F0] text-[#475569]"
                  }`}
              >
                {activeData ? activeData.recentReports.length : 0}
              </span>
            </button>
            <button
              type="button"
              aria-current={tab === "opportunities" ? "page" : undefined}
              onClick={() => handleSelectTab("opportunities")}
              className={`flex-auto lg:flex-none font-medium rounded-lg px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors duration-150 cursor-pointer ${tab === "opportunities"
                ? "bg-[#10B981] text-white shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
                }`}
            >
              {t.tabs.opportunities}
            </button>
          </nav>

          {/* Compact Utilities + Language Switcher */}
          <div className="order-2 lg:order-3 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="hidden xl:inline-flex items-center gap-1.5 border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors duration-150"
              >
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#10B981]" />
                <Send aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
                <span translate="no">@{telegram.botUsername}</span>
              </a>
            )}

            <div
              role="group"
              aria-label="Language"
              className="bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] flex items-center gap-0.5 shrink-0"
            >
              {LANG_OPTIONS.map((opt) => {
                const isActive = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setLang(opt.code)}
                    className={`font-medium text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg cursor-pointer transition-colors duration-150 ${isActive
                      ? "bg-[#10B981] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => replayTour(tab)}
              title={t.tour.aboutTooltip}
              aria-label={t.tour.aboutTooltip}
              className="min-h-[34px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] hover:border-[#10B981] text-[#0F172A] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150"
            >
              <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
              <span className="hidden md:inline">{t.tour.aboutLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title={t.auth.logoutBtn}
              aria-label={t.auth.logoutBtn}
              className="min-h-[34px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5 text-[#64748B]" />
              <span className="hidden sm:inline">{t.auth.logoutBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="asosiy-qism"
        tabIndex={-1}
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 scroll-mt-32 lg:scroll-mt-20 outline-none transition-[padding] duration-300 ${
          tourOpen ? "pb-36 sm:pb-32" : ""
        }`}
      >
        {tab === "opportunities" && (
          <OpportunitiesView
            onNotice={pushToast}
            onDataMutated={() => void refreshDashboardSilently()}
          />
        )}

        {tab !== "opportunities" && viewState.kind === "loading" && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs py-24 flex items-center justify-center gap-3 text-sm font-medium text-[#64748B]">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#10B981]" />
            <span>{t.loading}</span>
          </div>
        )}

        {tab !== "opportunities" && viewState.kind === "error" && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs py-16 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-xavf">
              <AlertCircle aria-hidden="true" className="h-4 w-4" />
              <span>{viewState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void initLoad()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t.retry}</span>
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
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-kulrang">
        <span>{t.footer.offlineBadge}</span>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("report-pdf")}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "report-pdf" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-[#10B981] shrink-0" />
            ) : (
              <FileText aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
            )}
            <span className="truncate">
              {exportingKind === "report-pdf" ? t.footer.preparing : t.footer.pdfBtn}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingKind !== null}
            onClick={() => void handleExport("pitch-deck")}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            {exportingKind === "pitch-deck" ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-[#10B981] shrink-0" />
            ) : (
              <Presentation aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
            )}
            <span className="truncate">
              {exportingKind === "pitch-deck" ? t.footer.preparing : t.footer.pptxBtn}
            </span>
          </button>
        </div>
      </footer>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] sm:max-w-sm rounded-lg border px-4 py-3 text-xs font-semibold flex items-center gap-2.5 shadow-md animate-toast-in ${toast.tone === "warning"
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

      <TourOverlay />
    </div>
  );
}

export default App;
