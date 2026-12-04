import React from "react";
import { Users } from "lucide-react";
import { resolveText, type UiDictionary } from "../../i18n";
import type { LanguageCode, TrafficLight, WorkforceRoleMetric } from "../../types";

interface WorkforceGridProps {
  lang: LanguageCode;
  t: UiDictionary;
  workforce: WorkforceRoleMetric[];
  missingOperatorsCount: number;
  idleLinesCount: number;
}

const BAR_STYLES: Record<TrafficLight, string> = {
  RED: "bg-[#EF4444]",
  YELLOW: "bg-[#F59E0B]",
  GREEN: "bg-[#10B981]",
};

export function WorkforceGrid({
  lang,
  t,
  workforce,
  missingOperatorsCount,
  idleLinesCount,
}: WorkforceGridProps): React.JSX.Element {
  return (
    <div className="enterprise-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-[#10B981]" />
            <span>{t.cluster.workforceTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{t.cluster.workforceSub}</p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] tabular-nums">
            {t.cluster.missingTotal}: {missingOperatorsCount} {t.cluster.staffUnit}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] tabular-nums">
            {t.cluster.idleLines}: {idleLinesCount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {workforce.map((item) => (
          <div
            key={item.id}
            className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">{resolveText(item.role, lang)}</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {item.assigned}/{item.required}
              </span>
            </div>

            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${BAR_STYLES[item.status]}`}
                style={{ width: `${Math.min(100, item.loadPct)}%` }}
              />
            </div>

            <div className="text-right text-[11px] font-mono font-bold text-slate-600 tabular-nums">
              {item.loadPct}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
