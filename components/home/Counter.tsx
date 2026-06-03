"use client";

import { useState, useEffect, useRef } from "react";

function easeOutExpo(t: number) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function formatCounterValue(value: number, target: number, mode: "full" | "compact") {
  if (mode === "compact") {
    if (target >= 1_000_000_000) {
      const n = value / 1_000_000_000;
      return `${n >= 10 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, "")}`;
    }
    if (target >= 1_000_000) {
      const n = value / 1_000_000;
      return `${n >= 10 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, "")}`;
    }
  }
  return Math.round(value).toLocaleString();
}

function counterSuffix(target: number, suffix: string, mode: "full" | "compact") {
  if (mode !== "compact") return suffix;
  if (target >= 1_000_000_000) return "B" + suffix.replace(/^\+/, "+");
  if (target >= 1_000_000) return "M" + suffix.replace(/^\+/, "+");
  return suffix;
}

export type CounterProps = {
  target: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  delay?: number;
  format?: "full" | "compact";
  className?: string;
};

export function Counter({
  target,
  suffix = "",
  prefix = "",
  duration = 2400,
  delay = 0,
  format = "full",
  className = "",
}: CounterProps) {
  const [value, setValue] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const ran = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let timeoutId: number | undefined;
    let rafId = 0;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || ran.current) return;
        ran.current = true;

        timeoutId = window.setTimeout(() => {
          setRevealed(true);
          const t0 = performance.now();

          const tick = (now: number) => {
            const t = Math.min((now - t0) / duration, 1);
            const eased = easeOutExpo(t);
            setValue(target * eased);

            if (t < 1) {
              rafId = requestAnimationFrame(tick);
            } else {
              setValue(target);
              setFinished(true);
            }
          };

          rafId = requestAnimationFrame(tick);
        }, delay);
      },
      { threshold: 0.2, rootMargin: "0px 0px -8% 0px" }
    );

    obs.observe(el);
    return () => {
      obs.disconnect();
      if (timeoutId) clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [target, duration, delay]);

  const displaySuffix = counterSuffix(target, suffix, format);

  return (
    <span
      ref={ref}
      className={`counter ${revealed ? "counter-revealed" : ""} ${finished ? "counter-finished" : ""} ${className}`.trim()}
      aria-label={`${prefix}${formatCounterValue(target, target, format)}${displaySuffix}`}
    >
      <span className="counter-glow" aria-hidden />
      {prefix}
      <span className="counter-digits">{formatCounterValue(value, target, format)}</span>
      <span className="counter-suffix">{displaySuffix}</span>
    </span>
  );
}
