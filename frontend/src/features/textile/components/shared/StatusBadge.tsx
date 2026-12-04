import React from "react";
import type { TrafficLight } from "../../types";

interface StatusBadgeProps {
  status: TrafficLight;
  label: string;
}

const PILL_STYLES: Record<TrafficLight, string> = {
  GREEN: "bg-[#D1FAE5] text-[#065F46]",
  YELLOW: "bg-[#FEF3C7] text-[#92400E]",
  RED: "bg-[#FEE2E2] text-[#991B1B]",
};

const DOT_STYLES: Record<TrafficLight, string> = {
  GREEN: "bg-[#10B981]",
  YELLOW: "bg-[#F59E0B]",
  RED: "bg-[#EF4444]",
};

export function StatusBadge({ status, label }: StatusBadgeProps): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${PILL_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${DOT_STYLES[status]}`} />
      <span>{label}</span>
    </span>
  );
}
