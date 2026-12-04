import React from "react";
import type { TrafficLight } from "../../types";

interface StatusPillProps {
  status: TrafficLight;
  label: string;
}

const STYLES: Record<TrafficLight, { dot: string; wrap: string }> = {
  RED: {
    dot: "bg-[#B42318]",
    wrap: "bg-[#FDF2F2] text-[#9F1C14] border-[#F8D0CE]",
  },
  YELLOW: {
    dot: "bg-[#B45309]",
    wrap: "bg-[#FEF7EC] text-[#92400E] border-[#F7DEB6]",
  },
  GREEN: {
    dot: "bg-[#165B33]",
    wrap: "bg-[#EEF6F1] text-[#165B33] border-[#C9E3D3]",
  },
};

export function StatusPill({ status, label }: StatusPillProps): React.JSX.Element {
  const s = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap transition-colors duration-200 ${s.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      <span>{label}</span>
    </span>
  );
}
