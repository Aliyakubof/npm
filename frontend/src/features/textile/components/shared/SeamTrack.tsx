import React, { useEffect, useState } from "react";
import { fmtNum } from "../../i18n";
import { buildSeam } from "../../seam";
import type { TextileOrder } from "../../types";

interface SeamTrackProps {
  order: TextileOrder;
  variant: "full" | "compact";
  active?: boolean;
}

export function SeamTrack({
  order,
  variant,
  active = false,
}: SeamTrackProps): React.JSX.Element {
  const [shown, setShown] = useState<number>(0);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(1));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const model = buildSeam(order);
  const stageSummary = model.stages
    .map((stage) => `${stage.labelUz} ${Math.round(stage.ratio * 100)}%`)
    .join(", ");
  const ariaLabel =
    model.lostQty > 0
      ? `${stageSummary}. ${fmtNum(model.lostQty)} ta kiyim hisobda yo'q`
      : stageSummary;

  if (variant === "compact") {
    const fillPct = Math.round(model.overallRatio * shown * 100);
    return (
      <div role="img" aria-label={ariaLabel} className="relative w-full py-1.5">
        <div className="seam-rail relative overflow-hidden">
          <div
            className="seam-fill"
            style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
          />
        </div>
        {model.breakAt !== null && (
          <span
            aria-hidden="true"
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-xavf ring-2 ${
              active ? "ring-indigo-och" : "ring-mato"
            }`}
            style={{ left: "62%" }}
          />
        )}
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="grid grid-cols-4 gap-1.5 sm:gap-2.5 items-start pt-1"
    >
      {model.stages.map((stage) => {
        const isBreak = model.breakAt === stage.id;
        const fillPct = Math.round(stage.ratio * shown * 100);

        return (
          <div key={stage.id} className="min-w-0">
            <div className={`relative h-3 flex items-center ${isBreak ? "pl-3" : ""}`}>
              {isBreak && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-xavf"
                />
              )}
              <div className="seam-rail relative flex-1 overflow-hidden">
                <div
                  className="seam-fill"
                  style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
                />
              </div>
            </div>
            <div className={`mt-1.5 space-y-0.5 min-w-0 ${isBreak ? "pl-3" : ""}`}>
              <div className="text-[12px] sm:text-[13px] font-medium text-siyoh leading-tight truncate">
                {stage.labelUz}
              </div>
              <div className="text-[11px] sm:text-[12px] text-kulrang tabular-nums leading-tight">
                {fmtNum(stage.qty)} ta
              </div>
              {isBreak && model.lostQty > 0 && (
                <div className="text-[11px] sm:text-[11.5px] font-semibold text-xavf tabular-nums leading-snug pt-0.5">
                  {fmtNum(model.lostQty)} ta yo'qolgan
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
