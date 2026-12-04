import React from "react";
import type { TrafficLight } from "../../types";

interface StatusPillProps {
  status: TrafficLight;
  label: string;
}

const STYLES: Record<TrafficLight, { dot: string; wrap: string }> = {
  RED: {
    dot: "bg-[#B42318]",
    wrap: "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]",
  },
  YELLOW: {
    dot: "bg-[#B54708]",
    wrap: "bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]",
  },
  GREEN: {
    dot: "bg-[#0F5132]",
    wrap: "bg-[#EEF7F2] text-[#0F5132] border-[#CBEAD9]",
  },
};

export function StatusPill({ status, label }: StatusPillProps): React.JSX.Element {
  const s = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${s.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      <span>{label}</span>
    </span>
  );
}
