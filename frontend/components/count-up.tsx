"use client";

import { useEffect, useRef, useState } from "react";
import { formatInr } from "@/lib/products";

/* =========================================================
   Price counter used everywhere a total changes (cart pill, cart
   drawer, checkout) on every screen size. Counts from the old amount
   to the new one, easing out. Skipped for reduced motion, and always
   lands on the real amount even if the tab pauses animation frames.
   ========================================================= */

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useCountUp(value: number, duration = 550) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const from = fromRef.current;
    if (from === value) return;
    if (reducedMotion()) {
      fromRef.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (value - from) * eased);
      fromRef.current = next;
      setShown(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const settle = window.setTimeout(() => {
      cancelAnimationFrame(raf);
      fromRef.current = value;
      setShown(value);
    }, duration + 80);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
    };
  }, [value, duration]);

  return shown;
}

/** An amount in rupees that counts to its new value */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const shown = useCountUp(value);
  return <span className={`count-up ${className}`.trim()}>{formatInr(shown)}</span>;
}
