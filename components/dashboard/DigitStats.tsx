"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

import type { DigitStat } from "@/lib/deriv/digits";
import { getLastDigit } from "@/lib/deriv/digits";

export type { DigitStat } from "@/lib/deriv/digits";
export { getLastDigit };

const ARC_COLORS = {
  high: "#22c55e",
  low: "#ef4444",
  neutral: "#64748b",
} as const;

type DigitRingProps = {
  stat: DigitStat;
  active: boolean;
  theme: "dark" | "light";
};

function DigitRing({ stat, active, theme }: DigitRingProps) {
  const { n, pct, tone } = stat;
  const size = 50;
  const stroke = 3;
  const r = (size - stroke) / 2 - 0.5;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const arcFraction = Math.min(1, Math.max(0, pct / 100));
  const arcLength = circumference * arcFraction;
  // Center the percentage arc at the bottom of the ring (6 o'clock).
  const arcStartRotation = arcFraction > 0 ? 90 - (360 * arcFraction) / 2 : 90;
  const ringFill = theme === "light" ? "#ffffff" : "#0f1620";
  const ringStroke =
    theme === "light" ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.12)";

  return (
    <div className={`dash-digit${active ? " is-active" : ""}`}>
      <div className="dash-digit-ring">
        <svg className="dash-digit-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden>
          <circle
            className="dash-digit-bg"
            cx={cx}
            cy={cy}
            r={r}
            fill={ringFill}
            stroke={ringStroke}
            strokeWidth={stroke}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={ARC_COLORS[tone]}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference - arcLength}`}
            transform={`rotate(${arcStartRotation} ${cx} ${cy})`}
          />
        </svg>
        <span className="dash-digit-num">{n}</span>
        <span className="dash-digit-pct">{pct.toFixed(1)}%</span>
      </div>
    </div>
  );
}

type DigitStatsProps = {
  stats: DigitStat[];
  lastDigit: number;
  theme?: "dark" | "light";
};

export function DigitStats({ stats, lastDigit, theme = "dark" }: DigitStatsProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [cursorX, setCursorX] = useState(0);

  const updateCursor = useCallback(() => {
    const track = trackRef.current;
    const slot = slotRefs.current[lastDigit];
    if (!track || !slot) return;
    const trackRect = track.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    setCursorX(slotRect.left + slotRect.width / 2 - trackRect.left);
  }, [lastDigit]);

  useLayoutEffect(() => {
    updateCursor();
  }, [updateCursor, stats]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(updateCursor);
    observer.observe(track);
    return () => observer.disconnect();
  }, [updateCursor]);

  return (
    <div className="dash-digits" aria-label="Digit statistics">
      <div className="dash-digits-track" ref={trackRef}>
        <div className="dash-digits-row">
          {stats.map((stat, index) => (
            <div
              key={stat.n}
              ref={(el) => {
                slotRefs.current[index] = el;
              }}
              className="dash-digit-slot"
            >
              <DigitRing stat={stat} active={stat.n === lastDigit} theme={theme} />
            </div>
          ))}
        </div>
        <div className="dash-digit-cursor-lane" aria-hidden>
          {stats.map((stat) => (
            <div key={stat.n} className="dash-digit-slot dash-digit-slot--tick">
              <span className="dash-digit-tick" />
            </div>
          ))}
          <span className="dash-digit-cursor" style={{ left: cursorX }} />
        </div>
      </div>
      <button type="button" className="dash-digits-info" aria-label="About digit statistics">
        i
      </button>
    </div>
  );
}
