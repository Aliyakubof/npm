import React, { useEffect, useState } from "react";
import { fmtNum } from "../../i18n";
import { buildSeam } from "../../seam";
import type { TextileOrder } from "../../types";

interface SeamTrackProps {
  order: TextileOrder;
  variant: "full" | "compact";
  active?: boolean;
  stageLabels?: [string, string, string, string];
  lostSuffix?: string;
  pcsWord?: string;
}

export function SeamTrack({
  order,
  variant,
  active = false,
  stageLabels,
  lostSuffix = "yo'qolgan",
  pcsWord = "ta",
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
    .map((stage, i) => {
      const lbl = stageLabels ? stageLabels[i] : stage.labelUz;
      return `${lbl} ${Math.round(stage.ratio * 100)}%`;
    })
    .join(", ");
  const ariaLabel =
    model.lostQty > 0
      ? `${stageSummary}. ${fmtNum(model.lostQty)} ${pcsWord} ${lostSuffix}`
      : stageSummary;

  if (variant === "compact") {
    const fillPct = Math.round(model.overallRatio * shown * 100);
    return (
      <div role="img" aria-label={ariaLabel} className="relative w-full py-1.5">
        <div className="seam-rail relative overflow-hidden">
          <div
            className={`seam-fill ${fillToneClass}`}
            style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
          />
        </div>
        {model.breakAt !== null && (
          <span
            aria-hidden="true"
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-xavf animate-risk-dot ring-2 ${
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
      className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-start pt-1"
    >
      {model.stages.map((stage, idx) => {
        const isBreak = model.breakAt === stage.id;
        const fillPct = Math.round(stage.ratio * shown * 100);
        const pctText = Math.round(stage.ratio * 100);
        const labelText = stageLabels ? stageLabels[idx] : stage.labelUz;

        return (
          <div
            key={stage.id}
            className={`min-w-0 rounded-xl border p-2.5 transition-colors duration-150 ${
              isBreak
                ? "bg-xavf-och/75 border-xavf-chegara"
                : "bg-mato border-ip"
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[12px]">
              <span className="font-semibold text-siyoh truncate">{labelText}</span>
              <span className="font-semibold text-kulrang tabular-nums shrink-0">{pctText}%</span>
            </div>

            <div className="relative h-3 flex items-center mt-1.5">
              {isBreak && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 h-2 w-2 rounded-full bg-xavf animate-risk-dot shrink-0"
                />
              )}
              <div className="seam-rail relative flex-1 overflow-hidden">
                <div
                  className={`seam-fill ${isBreak ? "seam-fill-red" : fillToneClass}`}
                  style={{ clipPath: `inset(0 ${100 - fillPct}% 0 0)` }}
                />
              </div>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-1 text-[11.5px] tabular-nums">
              <span className="text-kulrang font-medium">
                {fmtNum(stage.qty)} {pcsWord}
              </span>
              {isBreak && model.lostQty > 0 && (
                <span className="font-semibold text-xavf">
                  -{fmtNum(model.lostQty)} {pcsWord}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
