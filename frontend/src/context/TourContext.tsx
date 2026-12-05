import React, { createContext, useCallback, useContext, useState } from "react";

export type TourPage = "control" | "floor" | "opportunities";

export type TourStepId =
  | "control-kpi"
  | "control-alert"
  | "control-orders"
  | "control-inspector"
  | "control-bottom"
  | "floor-telegram"
  | "floor-composer"
  | "floor-feed"
  | "opp-agent"
  | "opp-skills"
  | "opp-export"
  | "opp-grants";

const PAGE_CANDIDATE_STEPS: Record<TourPage, ReadonlyArray<TourStepId>> = {
  control: [
    "control-kpi",
    "control-alert",
    "control-orders",
    "control-inspector",
    "control-bottom",
  ],
  floor: ["floor-telegram", "floor-composer", "floor-feed"],
  opportunities: ["opp-agent", "opp-skills", "opp-export", "opp-grants"],
};

const ALL_PAGES: ReadonlyArray<TourPage> = ["control", "floor", "opportunities"];

function seenStorageKey(page: TourPage): string {
  return `tekstil_tour_seen_${page}`;
}

function isPageSeen(page: TourPage): boolean {
  try {
    return window.localStorage.getItem(seenStorageKey(page)) === "1";
  } catch {
    return false;
  }
}

function markPageSeen(page: TourPage): void {
  try {
    window.localStorage.setItem(seenStorageKey(page), "1");
  } catch {
    // Ignore storage access restrictions
  }
}

function clearAllSeenPages(): void {
  try {
    for (const page of ALL_PAGES) {
      window.localStorage.removeItem(seenStorageKey(page));
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function findAvailableSteps(page: TourPage): TourStepId[] {
  const candidates = PAGE_CANDIDATE_STEPS[page];
  return candidates.filter((id) => document.querySelector(`[data-tour="${id}"]`) !== null);
}

interface TourContextValue {
  isOpen: boolean;
  activePage: TourPage | null;
  activeStepId: TourStepId | null;
  stepIndex: number;
  totalSteps: number;
  startIfFirstVisit: (page: TourPage) => void;
  nextStep: () => void;
  goToStep: (index: number) => void;
  skipTour: () => void;
  replayTour: (currentPage: TourPage) => void;
  resetActiveSession: () => void;
  getTourCardClass: (stepId: TourStepId) => string;
}

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [activePage, setActivePage] = useState<TourPage | null>(null);
  const [steps, setSteps] = useState<TourStepId[]>([]);
  const [stepIndex, setStepIndex] = useState<number>(0);

  const launchPageTour = useCallback((page: TourPage): void => {
    window.requestAnimationFrame(() => {
      const available = findAvailableSteps(page);
      if (available.length === 0) {
        return;
      }
      setActivePage(page);
      setSteps(available);
      setStepIndex(0);
    });
  }, []);

  const startIfFirstVisit = useCallback(
    (page: TourPage): void => {
      if (isPageSeen(page)) {
        return;
      }
      launchPageTour(page);
    },
    [launchPageTour]
  );

  const nextStep = useCallback((): void => {
    if (!activePage) {
      return;
    }
    if (stepIndex + 1 < steps.length) {
      setStepIndex(stepIndex + 1);
      return;
    }
    markPageSeen(activePage);
    setActivePage(null);
    setSteps([]);
    setStepIndex(0);
  }, [activePage, stepIndex, steps.length]);

  const goToStep = useCallback(
    (index: number): void => {
      if (index >= 0 && index < steps.length) {
        setStepIndex(index);
      }
    },
    [steps.length]
  );

  const skipTour = useCallback((): void => {
    if (activePage) {
      markPageSeen(activePage);
    }
    setActivePage(null);
    setSteps([]);
    setStepIndex(0);
  }, [activePage]);

  const replayTour = useCallback(
    (currentPage: TourPage): void => {
      clearAllSeenPages();
      launchPageTour(currentPage);
    },
    [launchPageTour]
  );

  const resetActiveSession = useCallback((): void => {
    setActivePage(null);
    setSteps([]);
    setStepIndex(0);
  }, []);

  const isOpen = activePage !== null && steps.length > 0 && stepIndex < steps.length;
  const activeStepId = isOpen ? steps[stepIndex] : null;

  const getTourCardClass = useCallback(
    (stepId: TourStepId): string =>
      activeStepId === stepId
        ? "tour-card-transition tour-card-active"
        : "tour-card-transition",
    [activeStepId]
  );

  return (
    <TourContext.Provider
      value={{
        isOpen,
        activePage,
        activeStepId,
        stepIndex,
        totalSteps: steps.length,
        startIfFirstVisit,
        nextStep,
        goToStep,
        skipTour,
        replayTour,
        resetActiveSession,
        getTourCardClass,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error("useTour must be used within TourProvider");
  }
  return ctx;
}
