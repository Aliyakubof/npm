import React from "react";
import type { UiDictionary } from "../../i18n";
import type { RiskCashDayPoint } from "../../types";

interface RiskCashChartProps {
  points: RiskCashDayPoint[];
  t: UiDictionary;
}

export function RiskCashChart({ points, t }: RiskCashChartProps): React.JSX.Element {
  const maxRisk = Math.max(100, ...points.map((p) => p.riskUsd));
  const maxCash = Math.max(20, ...points.map((p) => p.cashGapMlnUzs));

  return (
    <div className="enterprise-card rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t.overview.chartTitle}</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{t.overview.chartSubtitle}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#10B981]" />
            {t.overview.chartRiskLegend}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" />
            {t.overview.chartCashLegend}
          </span>
        </div>
      </div>

      <div className="h-44 grid grid-cols-12 items-end gap-1.5 sm:gap-2 pt-4 pb-1 border-b border-[#E2E8F0]">
        {points.map((pt) => {
          const riskHeight = Math.max(10, Math.round((pt.riskUsd / maxRisk) * 100));
          const cashHeight = Math.max(10, Math.round((pt.cashGapMlnUzs / maxCash) * 100));

          return (
            <div key={pt.dayLabel} className="h-full flex items-end justify-center gap-1 group">
              <div
                title={`Day ${pt.dayLabel}: $${pt.riskUsd}`}
                className="w-2.5 sm:w-3.5 rounded-t bg-[#10B981] group-hover:bg-[#059669] transition-all duration-200"
                style={{ height: `${riskHeight}%` }}
              />
              <div
                title={`Day ${pt.dayLabel}: ${pt.cashGapMlnUzs} ${t.currencyMlnUzs}`}
                className={`w-2 sm:w-2.5 rounded-t transition-all duration-200 ${
                  pt.isPayrollDay ? "bg-[#EF4444]" : "bg-[#F59E0B]/75"
                }`}
                style={{ height: `${cashHeight}%` }}
              />
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-1.5 sm:gap-2 text-[11px] font-mono text-slate-500">
        {points.map((pt) => (
          <span
            key={pt.dayLabel}
            className={`text-center tabular-nums ${
              pt.isPayrollDay ? "font-bold text-[#991B1B]" : ""
            }`}
          >
            {pt.dayLabel}
          </span>
        ))}
      </div>
    </div>
  );
}
