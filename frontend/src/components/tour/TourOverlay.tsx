import React, { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useTour } from "../../context/TourContext";

interface PopoverGeometry {
  top: number;
  left: number;
  width: number;
  caretLeft: number;
  placement: "below" | "above";
  showCaret: boolean;
  visible: boolean;
}

const ESTIMATED_POPOVER_HEIGHT = 178;

function getHeaderOffsetPx(): number {
  const header = document.querySelector<HTMLElement>("header");
  if (!header) {
    return 82;
  }
  return Math.ceil(header.getBoundingClientRect().height) + 12;
}

export function TourOverlay(): React.JSX.Element | null {
  const { t } = useLanguage();
  const { isOpen, activeStepId, stepIndex, totalSteps, nextStep, goToStep, skipTour } =
    useTour();

  const [geo, setGeo] = useState<PopoverGeometry>({
    top: 160,
    left: 24,
    width: 380,
    caretLeft: 32,
    placement: "below",
    showCaret: true,
    visible: false,
  });

  const measureTarget = useCallback(() => {
    if (!activeStepId) {
      return;
    }
    const target = document.querySelector<HTMLElement>(`[data-tour="${activeStepId}"]`);
    if (!target) {
      return;
    }

    const rect = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const headerOffset = getHeaderOffsetPx();
    const viewportMargin = vw < 640 ? 12 : 16;
    const width = Math.min(420, Math.max(240, vw - viewportMargin * 2));
    const targetCenterX = rect.left + rect.width / 2;
    const rawLeft = targetCenterX - width / 2;
    const left = Math.max(
      viewportMargin,
      Math.min(vw - width - viewportMargin, rawLeft)
    );
    const caretLeft = Math.max(22, Math.min(width - 34, targetCenterX - left - 6));

    const belowTop = rect.bottom + 14;
    const fitsBelow = belowTop + ESTIMATED_POPOVER_HEIGHT <= vh - 12;
    const fitsAbove = rect.top - ESTIMATED_POPOVER_HEIGHT - 14 >= headerOffset;

    let placement: "below" | "above" = "below";
    let showCaret = true;
    let top = belowTop;
    if (!fitsBelow && fitsAbove && rect.height < vh * 0.65) {
      placement = "above";
      top = Math.max(headerOffset, rect.top - ESTIMATED_POPOVER_HEIGHT - 14);
    } else if (!fitsBelow) {
      showCaret = false;
      top = Math.max(headerOffset, vh - ESTIMATED_POPOVER_HEIGHT - 16);
    }

    setGeo({
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(width),
      caretLeft: Math.round(caretLeft),
      placement,
      showCaret,
      visible: true,
    });
  }, [activeStepId]);

  // Smoothly scroll viewport so active card + explanation underneath fit comfortably
  useEffect(() => {
    if (!isOpen || !activeStepId) {
      return;
    }
    const target = document.querySelector<HTMLElement>(`[data-tour="${activeStepId}"]`);
    if (!target) {
      return;
    }

    const rect = target.getBoundingClientRect();
    const vh = window.innerHeight;
    const headerOffset = getHeaderOffsetPx();
    const docTop = rect.top + window.scrollY;
    const docBottom = rect.bottom + window.scrollY;

    let desiredScrollY = window.scrollY;
    if (rect.height + ESTIMATED_POPOVER_HEIGHT + 36 <= vh - headerOffset) {
      desiredScrollY = Math.max(
        0,
        docTop - headerOffset - (vh - headerOffset - (rect.height + ESTIMATED_POPOVER_HEIGHT)) * 0.35
      );
    } else {
      desiredScrollY = Math.max(0, docBottom + ESTIMATED_POPOVER_HEIGHT + 28 - vh);
    }

    if (Math.abs(desiredScrollY - window.scrollY) > 12) {
      window.scrollTo({ top: desiredScrollY, behavior: "smooth" });
    }

    measureTarget();

    // Keep synced during CSS scale & smooth-scroll animations (~500ms)
    let frameId = 0;
    const startTime = performance.now();
    function tick(): void {
      measureTarget();
      if (performance.now() - startTime < 520) {
        frameId = window.requestAnimationFrame(tick);
      }
    }
    frameId = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen, activeStepId, measureTarget]);

  // Reposition on window resize & user scroll
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleUpdate = (): void => measureTarget();
    window.addEventListener("scroll", handleUpdate, { passive: true });
    window.addEventListener("resize", handleUpdate, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleUpdate);
      window.removeEventListener("resize", handleUpdate);
    };
  }, [isOpen, measureTarget]);

  // Keyboard navigation (Escape closes, Enter / ArrowRight advances)
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKey(e: KeyboardEvent): void {
      if (e.key === "Escape") {
        skipTour();
      } else if (e.key === "ArrowRight") {
        nextStep();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, skipTour, nextStep]);

  if (!isOpen || !activeStepId) {
    return null;
  }

  const copy = t.tour.steps[activeStepId];

  return (
    <>
      {/* Subtle backdrop isolating the elevated card */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-[#0F172A]/45 transition-opacity duration-300"
      />

      {/* Gliding explanation popover anchored underneath the enlarged card */}
      <aside
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-step-title"
        style={{
          top: `${geo.top}px`,
          left: `${geo.left}px`,
          width: `${geo.width}px`,
        }}
        className={`fixed z-50 max-h-[calc(100vh-112px)] overflow-y-auto rounded-xl border border-[#10B981] bg-white p-3.5 sm:p-4 shadow-[0_20px_45px_-10px_rgba(15,23,42,0.28)] transition-[top,left,width,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          geo.visible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {geo.showCaret && (
          <span
            aria-hidden="true"
            style={{ left: `${geo.caretLeft}px` }}
            className={`absolute h-3 w-3 rotate-45 bg-white ${
              geo.placement === "below"
                ? "-top-[7px] border-l border-t border-[#10B981]"
                : "-bottom-[7px] border-r border-b border-[#10B981]"
            }`}
          />
        )}

        <div key={activeStepId} className="space-y-3 animate-tour-step">
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-bold text-[#065F46] tabular-nums shrink-0">
                {t.tour.stepOf(stepIndex + 1, totalSteps)}
              </span>
              <h3
                id="tour-step-title"
                className="text-sm font-bold text-[#0F172A] leading-snug"
              >
                {copy.title}
              </h3>
            </div>

            <button
              type="button"
              onClick={skipTour}
              aria-label={t.tour.skipBtn}
              className="h-7 w-7 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">{copy.desc}</p>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToStep(idx)}
                  tabIndex={-1}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === stepIndex ? "w-5 bg-[#10B981]" : "w-1.5 bg-[#CBD5E1]"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={skipTour}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                {t.tour.skipBtn}
              </button>
              <button
                type="button"
                onClick={nextStep}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] active:translate-y-px text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 transition-[background-color,transform] duration-150 cursor-pointer"
              >
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t.tour.gotItBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
