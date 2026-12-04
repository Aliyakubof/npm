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
  const fillToneClass =
    order.status === "GREEN"
      ? "seam-fill-green"
      : order.status === "RED"
        ? "seam-fill-red"
        : order.status === "YELLOW"
          ? "seam-fill-amber"
          : "";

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
      <div role="img" aria-label={ariaLabel} className="relative w-full py-1">
        <div className="seam-rail relative overflow-hidden">
          <div
            className={`seam-fill ${fillToneClass}`}
            style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
          />
        </div>
        {model.breakAt !== null && (
          <span
            aria-hidden="true"
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-xavf ring-2 ${
              active ? "ring-brend-och" : "ring-mato"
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
      className="grid grid-cols-2 sm:grid-cols-4 border border-ip rounded-lg overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-ip bg-mato"
    >
      {model.stages.map((stage) => {
        const isBreak = model.breakAt === stage.id;
        const fillPct = Math.round(stage.ratio * shown * 100);

        return (
          <div
            key={stage.id}
            className={`p-3 min-w-0 ${isBreak ? "bg-xavf-och/50" : "bg-mato"}`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-siyoh truncate">{stage.labelUz}</span>
              <span className="text-kulrang tabular-nums shrink-0">
                {Math.round(stage.ratio * 100)}%
              </span>
            </div>

            <div className="mt-2 seam-rail relative overflow-hidden">
              <div
                className={`seam-fill ${isBreak ? "seam-fill-red" : fillToneClass}`}
                style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-1 text-xs tabular-nums">
              <span className="font-medium text-siyoh">{fmtNum(stage.qty)} ta</span>
              {isBreak && model.lostQty > 0 && (
                <span className="font-bold text-xavf">-{fmtNum(model.lostQty)}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
