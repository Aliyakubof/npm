import React, { useEffect, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import {
  checkLiveAiMode,
  ingestBrigadirReport,
  loadTextileDashboard,
  resetTextileDemo,
} from "./features/textile/api";
import { BrigadirPage } from "./features/textile/components/brigadir/BrigadirPage";
import { ClusterPage } from "./features/textile/components/cluster/ClusterPage";
import { Sidebar } from "./features/textile/components/layout/Sidebar";
import { TopBar } from "./features/textile/components/layout/TopBar";
import { OrdersPage } from "./features/textile/components/orders/OrdersPage";
import { OverviewPage } from "./features/textile/components/overview/OverviewPage";
import {
  applySimulationToDashboard,
  createBaselineSimulationParams,
} from "./features/textile/data/simulator";
import { DICTIONARY } from "./features/textile/i18n";
import { getCanonicalPath, resolvePageFromPath } from "./features/textile/router";
import type {
  DashboardViewState,
  IngestInput,
  LanguageCode,
  PageId,
  SimulationParams,
} from "./features/textile/types";

const LANG_KEY = "tekstil_copilot_lang";

function getInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === "uz" || saved === "ru" || saved === "en") {
      return saved;
    }
  } catch {
    // Ignore storage restriction
  }
  return "uz";
}

export function App(): React.JSX.Element {
  const [lang, setLang] = useState<LanguageCode>(getInitialLanguage);
  const [activePage, setActivePage] = useState<PageId>(() =>
    resolvePageFromPath(window.location.pathname)
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [liveAiEnabled, setLiveAiEnabled] = useState<boolean>(false);
  const [viewState, setViewState] = useState<DashboardViewState>({ kind: "loading" });
  const [simParams, setSimParams] = useState<SimulationParams>(() =>
    createBaselineSimulationParams("ord-304")
  );

  const t = DICTIONARY[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const initialPage = resolvePageFromPath(window.location.pathname);
    const canonical = getCanonicalPath(initialPage);
    if (window.location.pathname !== canonical) {
      window.history.replaceState(null, "", canonical);
    }

    function handlePopState(): void {
      setActivePage(resolvePageFromPath(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  async function initLoad(): Promise<void> {
    setViewState({ kind: "loading" });
    try {
      const [liveAi, data] = await Promise.all([
        checkLiveAiMode(),
        loadTextileDashboard(),
      ]);
      setLiveAiEnabled(liveAi);
      setViewState({ kind: "ready", data });
      setSimParams(createBaselineSimulationParams(data.orders[0]?.id ?? "ord-304"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard";
      setViewState({ kind: "error", message: msg });
    }
  }

  useEffect(() => {
    void initLoad();
  }, []);

  useEffect(() => {
    if (viewState.kind !== "ready") {
      return;
    }
    const timer = window.setInterval(() => {
      void loadTextileDashboard()
        .then((fresh) => {
          setViewState((curr) =>
            curr.kind === "ready" ? { kind: "ready", data: fresh } : curr
          );
        })
        .catch(() => {
          // Keep current state when offline
        });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [viewState.kind]);

  function handleLanguageChange(nextLang: LanguageCode): void {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // Ignore storage restriction
    }
  }

  function handleNavigate(page: PageId, orderId?: string): void {
    const targetPath = getCanonicalPath(page);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
    }
    setActivePage(page);
    if (orderId) {
      setSimParams((prev) => ({ ...prev, orderId }));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleIngest(input: IngestInput): Promise<void> {
    if (viewState.kind !== "ready") {
      return;
    }
    const previous = viewState.data;
    setViewState({ kind: "busy", data: previous });
    try {
      const updated = await ingestBrigadirReport(previous, input);
      setViewState({ kind: "ready", data: updated });
      const matched = updated.orders.find((o) => o.code === updated.pripiskaAlert.orderCode);
      if (matched) {
        setSimParams(createBaselineSimulationParams(matched.id));
      }
    } catch {
      setViewState({ kind: "ready", data: previous });
    }
  }

  async function handleResetDemo(): Promise<void> {
    if (viewState.kind === "loading" || viewState.kind === "error") {
      void initLoad();
      return;
    }
    const previous = viewState.data;
    setViewState({ kind: "busy", data: previous });
    try {
      const fresh = await resetTextileDemo();
      setViewState({ kind: "ready", data: fresh });
      setSimParams(createBaselineSimulationParams(fresh.orders[0]?.id ?? "ord-304"));
    } catch {
      setViewState({ kind: "ready", data: previous });
    }
  }

  const busy = viewState.kind === "busy" || viewState.kind === "loading";
  const baselineData =
    viewState.kind === "ready" || viewState.kind === "busy" ? viewState.data : null;

  const simulated = baselineData
    ? applySimulationToDashboard(baselineData, simParams)
    : null;

  const activeData = simulated?.dashboard ?? null;

  return (
    <div className="min-h-screen w-full flex items-start bg-[#F8FAFC]">
      <Sidebar
        activePage={activePage}
        t={t}
        redOrdersCount={activeData?.redOrdersCount ?? 0}
        liveAiEnabled={liveAiEnabled}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onSelectPage={(page) => handleNavigate(page)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activePage={activePage}
          lang={lang}
          t={t}
          busy={busy}
          onLanguageChange={handleLanguageChange}
          onResetDemo={() => void handleResetDemo()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 min-w-0 w-full p-5 sm:p-6 max-w-[1440px] mx-auto">
          {viewState.kind === "loading" && (
            <div className="enterprise-card rounded-xl p-12 flex items-center justify-center gap-3 text-sm font-semibold text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
              <span>{t.loading}</span>
            </div>
          )}

          {viewState.kind === "error" && (
            <div className="enterprise-card rounded-xl p-12 flex flex-col items-center justify-center gap-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#991B1B]">
                <AlertTriangle className="h-5 w-5" />
                <span>{viewState.message}</span>
              </div>
              <button
                type="button"
                onClick={() => void initLoad()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.retry}
              </button>
            </div>
          )}

          {baselineData && activeData && simulated && (
            <>
              {activePage === "overview" && (
                <OverviewPage
                  lang={lang}
                  t={t}
                  data={activeData}
                  onNavigate={handleNavigate}
                />
              )}
              {activePage === "brigadir" && (
                <BrigadirPage
                  lang={lang}
                  t={t}
                  messages={activeData.messages}
                  presets={activeData.presets}
                  busy={busy}
                  onSendIngest={(input) => void handleIngest(input)}
                />
              )}
              {activePage === "orders" && (
                <OrdersPage
                  lang={lang}
                  t={t}
                  baselineData={baselineData}
                  activeData={activeData}
                  simParams={simParams}
                  simOutcome={simulated.outcome}
                  onChangeSimParams={setSimParams}
                  onResetWhatIf={() =>
                    setSimParams(createBaselineSimulationParams(simParams.orderId))
                  }
                />
              )}
              {activePage === "cluster" && (
                <ClusterPage lang={lang} t={t} data={activeData} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
