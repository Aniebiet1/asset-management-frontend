import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { EASE_OUT } from "@/lib/motion";

interface CountUpProps {
  value: number;
  /** Formats the in-flight integer; defaults to locale grouping. */
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}

/**
 * A figure that counts up to its value the first time it appears, then just updates. Used by KPI
 * tiles once their data lands; refetches snap straight to the new number so a tile never
 * re-animates while someone is reading it.
 */
export function CountUp({ value, format = (n) => n.toLocaleString(), duration = 0.6, className }: CountUpProps) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(() => (reduceMotion ? value : 0));
  const animatedOnce = useRef(false);

  useEffect(() => {
    if (animatedOnce.current || reduceMotion) {
      setShown(value);
      return;
    }
    animatedOnce.current = true;
    const controls = animate(0, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => setShown(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, duration, reduceMotion]);

  return (
    <span className={className} aria-label={format(value)}>
      {format(shown)}
    </span>
  );
}
