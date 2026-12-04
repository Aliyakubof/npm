import React from "react";

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: React.ReactNode;
  deltaBadge?: React.ReactNode;
  tone?: "emerald" | "amber" | "rose";
}

const TONE_STYLES: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  emerald: "bg-[#ECFDF5] text-[#059669]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  rose: "bg-[#FEE2E2] text-[#991B1B]",
};

export function KpiCard({
  label,
  value,
  hint,
  icon,
  deltaBadge,
  tone = "emerald",
}: KpiCardProps): React.JSX.Element {
  return (
    <div className="enterprise-card rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{label}</span>
        <span
          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${TONE_STYLES[tone]}`}
        >
          {icon}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 tabular-nums leading-none">
          {value}
        </div>
        {deltaBadge}
      </div>
      <p className="text-xs text-slate-500 font-medium">{hint}</p>
    </div>
  );
}
