import React from "react";
import { useLanguage } from "../../../../context/LanguageContext";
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
}: SeamTrackProps): React.JSX.Element {
  const { t } = useLanguage();
  const model = buildSeam(order);

  const stageLabelById: Record<string, string> = {
    cut: t.seam.cut,
    sew: t.seam.sew,
    qc: t.seam.qc,
    pack: t.seam.pack,
  };

  const stageSummary = model.stages
    .map((stage) => `${stageLabelById[stage.id] ?? stage.labelUz} ${Math.round(stage.ratio * 100)}%`)
    .join(", ");
  const ariaLabel =
    model.lostQty > 0
      ? `${stageSummary}. ${t.seam.missingAria(fmtNum(model.lostQty))}`
      : stageSummary;

  const barColor =
    order.status === "RED"
      ? "bg-[#EF4444]"
      : order.status === "YELLOW"
        ? "bg-[#F59E0B]"
        : "bg-[#10B981]";

  if (variant === "compact") {
    const fillPct = Math.round(model.overallRatio * 100);
    return (
      <div role="img" aria-label={ariaLabel} className="w-full py-1">
        <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="grid grid-cols-2 sm:grid-cols-4 border border-[#E2E8F0] rounded-lg overflow-hidden bg-white"
    >
      {model.stages.map((stage, idx) => {
        const isBreak = model.breakAt === stage.id;
        const fillPct = Math.round(stage.ratio * 100);
        const label = stageLabelById[stage.id] ?? stage.labelUz;
        const borderClasses = [
          idx < 2 ? "border-b sm:border-b-0 border-[#E2E8F0]" : "",
          idx % 2 === 0 ? "border-r border-[#E2E8F0]" : "",
          idx < 3 ? "sm:border-r sm:border-[#E2E8F0]" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div
            key={stage.id}
            className={`p-3 min-w-0 ${borderClasses} ${isBreak ? "bg-[#FEF2F2]/60" : "bg-white"}`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A] truncate">{label}</span>
              <span className="text-[#475569] tabular-nums shrink-0">
                {fillPct}%
              </span>
            </div>

            <div className="mt-2 h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${isBreak ? "bg-[#EF4444]" : barColor}`}
                style={{ width: `${fillPct}%` }}
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums">
              <span className="font-medium text-[#0F172A]">
                {fmtNum(stage.qty)} {t.seam.unit}
              </span>
              {isBreak && model.lostQty > 0 && (
                <span className="font-bold text-[#DC2626]">-{fmtNum(model.lostQty)}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
