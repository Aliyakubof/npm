import React from "react";
import type { TrafficLight } from "../../types";

interface StatusPillProps {
  status: TrafficLight;
  label: string;
}

const STYLES: Record<TrafficLight, { dot: string; wrap: string }> = {
  RED: {
    dot: "bg-xavf animate-risk-dot",
    wrap: "bg-xavf-och text-xavf border-xavf-chegara",
  },
  YELLOW: {
    dot: "bg-diqqat",
    wrap: "bg-diqqat-och text-diqqat border-diqqat-chegara",
  },
  GREEN: {
    dot: "bg-joyida",
    wrap: "bg-joyida-och text-joyida border-joyida-chegara",
  },
};

export function StatusPill({ status, label }: StatusPillProps): React.JSX.Element {
  const s = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors duration-200 ${s.wrap}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${s.dot}`} />
      <span>{label}</span>
    </span>
  );
}
