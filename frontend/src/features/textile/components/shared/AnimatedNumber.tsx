import React, { useEffect, useRef, useState } from "react";
import { fmtNum } from "../../i18n";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
}

/** Displays numbers immediately on load and smoothly interpolates subsequent live changes. */
export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 420,
}: AnimatedNumberProps): React.JSX.Element {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === value) {
      return;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    function frame(now: number): void {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (value - startVal) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    }

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const formatted = decimals > 0 ? displayValue.toFixed(decimals) : fmtNum(displayValue);
  return <>{formatted}</>;
}
