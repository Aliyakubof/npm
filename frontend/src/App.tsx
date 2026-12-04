import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Presentation,
  RefreshCw,
  Send,
  Settings,
} from "lucide-react";
import { fetchAuthMe, logoutManager } from "./features/auth/api";
import { LoginView } from "./features/auth/components/LoginView";
import type { AuthStatus, AuthViewState } from "./features/auth/types";
import {
  downloadArtifact,
  fetchDashboardIfChanged,
  fetchTelegramStatus,
  submitBrigadirReport,
  triggerTelegramSync,
  UnauthorizedError,
} from "./features/textile/api";
import { FloorReportView } from "./features/textile/components/brigadir/FloorReportView";
import { HomeView } from "./features/textile/components/overview/HomeView";
import { SettingsView } from "./features/textile/components/settings/SettingsView";
import type {
  DashboardData,
  DashboardViewState,
  IngestInputPayload,
  TelegramStatus,
  ToastNotice,
} from "./features/textile/types";

type SimpleTab = "control" | "floor" | "settings";

function readInitialUrlState(): { tab: SimpleTab; orderId: string } {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab");
  const rawOrder = params.get("order")?.trim() ?? "";
  const tab: SimpleTab =
    rawTab === "floor" || rawTab === "brigadir"
      ? "floor"
      : rawTab === "settings"
        ? "settings"
        : "control";
  return { tab, orderId: rawOrder };
}

export function App(): React.JSX.Element {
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
  const etagRef = useRef<string | null>(null);
  const urlOrderRef = useRef<string>(initialUrl.orderId);

  function pushToast(tone: ToastNotice["tone"], text: string): void {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }

  const handleUnauthorized = useCallback((): void => {
    etagRef.current = null;
    setViewState({ kind: "loading" });
    void fetchAuthMe()
      .then((status) => {
        if (status.authenticated && status.user) {
          setAuthState({ kind: "authenticated", status, user: status.user });
        } else {
          setAuthState({ kind: "unauthenticated", status });
        }
      })
      .catch(() => {
        setAuthState({
          kind: "unauthenticated",
          status: {
            authenticated: false,
            authConfigured: true,
            user: null,
            botUsername: null,
            botLink: null,
            publicUrl: null,
          },
        });
      });
  }, []);

  const loadInitialDashboard = useCallback(async (): Promise<void> => {
    setViewState({ kind: "loading" });
    etagRef.current = null;
    try {
      const [dashRes, tg] = await Promise.all([
        fetchDashboardIfChanged(null),
        fetchTelegramStatus(),
      ]);
      if (dashRes.changed) {
        const dash = dashRes.data;
        etagRef.current = dashRes.etag;
        lastReportIdRef.current = dash.recentReports[0]?.id ?? 0;
        setTelegram(tg);
        setViewState({ kind: "ready", data: dash });
        const hasUrlOrder = dash.orders.some((o) => o.id === urlOrderRef.current);
        if (!hasUrlOrder) {
          setSelectedOrderId(dash.orders[0]?.id ?? "");
        }
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      setViewState({
        kind: "error",
        message: err instanceof Error ? err.message : "Serverga ulanib bo'lmadi",
      });
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    async function bootstrap(): Promise<void> {
      try {
        const status = await fetchAuthMe();
        if (!active) {
          return;
        }
        if (status.authenticated && status.user) {
          setAuthState({ kind: "authenticated", status, user: status.user });
          await loadInitialDashboard();
        } else {
          setAuthState({ kind: "unauthenticated", status });
        }
      } catch {
        if (active) {
          setAuthState({
            kind: "unauthenticated",
            status: {
              authenticated: false,
              authConfigured: true,
              user: null,
              botUsername: null,
              botLink: null,
              publicUrl: null,
            },
          });
        }
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadInitialDashboard]);

  useEffect(() => {
    if (authState.kind !== "authenticated") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    if (selectedOrderId) {
      params.set("order", selectedOrderId);
    } else {
      params.delete("order");
    }
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [authState.kind, tab, selectedOrderId]);

  const syncIfChanged = useCallback(async (): Promise<void> => {
    if (document.visibilityState === "hidden") {
      return;
    }
    try {
      const dashRes = await fetchDashboardIfChanged(etagRef.current);
      if (!dashRes.changed) {
        return;
      }
      etagRef.current = dashRes.etag;
      const fresh = dashRes.data;
      const newestId = fresh.recentReports[0]?.id ?? 0;
      if (newestId > lastReportIdRef.current) {
        lastReportIdRef.current = newestId;
        pushToast("info", "Telegramdan yangi xabar keldi");
      }
      setViewState((curr) =>
        curr.kind === "ready" ? { kind: "ready", data: fresh } : curr
      );
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
      }
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (authState.kind !== "authenticated" || viewState.kind !== "ready") {
      return;
    }
    const timer = window.setInterval(() => {
      void syncIfChanged();
    }, 3000);
    const onVisibility = (): void => {
      if (document.visibilityState === "visible") {
        void syncIfChanged();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [authState.kind, viewState.kind, syncIfChanged]);

  function applyFreshDashboard(fresh: DashboardData, focusOrderId?: string): void {
    etagRef.current = `W/"textile-v${fresh.dataVersion}"`;
    lastReportIdRef.current = fresh.recentReports[0]?.id ?? lastReportIdRef.current;
    setViewState({ kind: "ready", data: fresh });
    if (focusOrderId !== undefined) {
      setSelectedOrderId(focusOrderId);
    } else if (!fresh.orders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(fresh.orders[0]?.id ?? "");
    }
  }

  async function handleIngest(input: IngestInputPayload): Promise<boolean> {
    if (viewState.kind !== "ready") {
      return false;
    }
    const prev = viewState.data;
    setViewState({ kind: "busy", data: prev });
    try {
      const res = await submitBrigadirReport(input);
      const nextFocus =
        res.parsed.orderId !== "BIRIKTIRILMAGAN" ? res.parsed.orderId : undefined;
      applyFreshDashboard(res.dashboard, nextFocus);
      pushToast(
        res.alertCount > 0 ? "warning" : "success",
        res.alertCount > 0
          ? `${res.parsed.lineId}: hisobda farq aniqlandi`
          : "Hisobot bazaga yozildi"
      );
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return false;
      }
      setViewState({ kind: "ready", data: prev });
      pushToast("warning", err instanceof Error ? err.message : "Xabar yuborilmadi");
      return false;
    }
  }

  async function handleSyncTelegram(): Promise<void> {
    setSyncingTelegram(true);
    try {
      const syncRes = await triggerTelegramSync();
      const [dashRes, freshTg] = await Promise.all([
        fetchDashboardIfChanged(null),
        fetchTelegramStatus(),
      ]);
      setTelegram(freshTg);
      if (dashRes.changed) {
        etagRef.current = dashRes.etag;
        lastReportIdRef.current = dashRes.data.recentReports[0]?.id ?? lastReportIdRef.current;
        setViewState({ kind: "ready", data: dashRes.data });
      }
      pushToast(
        syncRes.reportsIngested.length > 0 ? "success" : "info",
        syncRes.statusNoteUz
      );
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      pushToast("warning", err instanceof Error ? err.message : "Bot tekshiruvida xatolik");
    } finally {
      setSyncingTelegram(false);
    }
  }

  function handleDecisionApplied(fresh: DashboardData, orderId: string): void {
    applyFreshDashboard(fresh, orderId);
    pushToast("success", "Qaror qo'llandi, buyurtma yangilandi");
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
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      pushToast("warning", err instanceof Error ? err.message : "Fayl yuklanmadi");
    } finally {
      setExportingKind(null);
    }
  }

  async function handleLogout(): Promise<void> {
    etagRef.current = null;
    try {
      const status = await logoutManager();
      setAuthState({ kind: "unauthenticated", status });
    } catch {
      handleUnauthorized();
    }
  }

  function handleAuthenticated(next: AuthStatus): void {
    if (next.authenticated && next.user) {
      setAuthState({ kind: "authenticated", status: next, user: next.user });
      void loadInitialDashboard();
    }
  }

  function handleAuthStatusUpdated(next: AuthStatus): void {
    if (next.authenticated && next.user) {
      setAuthState({ kind: "authenticated", status: next, user: next.user });
      void fetchTelegramStatus()
        .then(setTelegram)
        .catch(() => {});
    }
  }

  if (authState.kind === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-osmon">
        <div className="sheet rounded-lg px-6 py-4 flex items-center gap-3 text-sm font-medium text-kulrang">
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brend" />
          <span>Tekshirilmoqda…</span>
        </div>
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brend focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Asosiy qismga o&apos;tish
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
                <path d="M2.5 5h11v1.8H9.1V13H6.9V6.8H2.5V5z" fill="currentColor" />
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
                {activeData?.factoryName ?? "Tikuv Fabrikasi"}
              </div>
            </div>
          </div>

          {/* Crisp Underline Navigation Tabs */}
          <nav
            aria-label="Asosiy bo'limlar"
            className="order-3 w-full grid grid-cols-3 sm:order-2 sm:w-auto sm:flex items-center gap-1 sm:gap-5 border-t sm:border-t-0 border-ip"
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
            <button
              type="button"
              aria-current={tab === "settings" ? "page" : undefined}
              onClick={() => setTab("settings")}
              className={`min-h-[44px] sm:h-[58px] px-2 text-xs sm:text-[13.5px] font-semibold border-b-2 transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === "settings"
                  ? "border-brend text-brend"
                  : "border-transparent text-kulrang hover:text-siyoh"
              }`}
            >
              <Settings aria-hidden="true" className="h-3.5 w-3.5 hidden sm:inline" />
              <span>Sozlamalar</span>
            </button>
          </nav>

          {/* Compact Utilities */}
          <div className="order-2 sm:order-3 flex items-center justify-end gap-2 shrink-0 py-2">
            {telegram.botLink && (
              <a
                href={telegram.botLink}
                target="_blank"
                rel="noreferrer"
                className="min-h-[36px] hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-ip hover:bg-osmon text-siyoh text-xs font-medium transition-colors duration-150"
              >
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-joyida" />
                <Send aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
                <span translate="no">@{telegram.botUsername}</span>
              </a>
            )}
            <span className="hidden sm:inline text-xs font-medium text-kulrang px-1">
              {authState.user.displayName}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5 text-kulrang" />
              <span>Chiqish</span>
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
              onClick={() => void loadInitialDashboard()}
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
            onDataUpdated={applyFreshDashboard}
            onDecisionApplied={handleDecisionApplied}
            onOpenFloorTab={() => setTab("floor")}
            onOpenSettingsTab={() => setTab("settings")}
            onNotice={pushToast}
            onUnauthorized={handleUnauthorized}
          />
        )}

        {activeData && tab === "floor" && (
          <FloorReportView
            data={activeData}
            telegram={telegram}
            defaultSenderName={authState.user.displayName}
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

        {activeData && tab === "settings" && (
          <SettingsView
            data={activeData}
            user={authState.user}
            telegram={telegram}
            onAuthUpdated={handleAuthStatusUpdated}
            onDataUpdated={(fresh) => applyFreshDashboard(fresh)}
            onNotice={pushToast}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 border-t border-ip flex flex-wrap items-center justify-between gap-3 text-xs text-kulrang">
        <span>Tekstil Yordamchi — Jonli ishlab chiqarish nazorati</span>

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
