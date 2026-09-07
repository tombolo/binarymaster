"use client";

import { useEffect, useRef, useState } from "react";
import { STATS_GRID } from "./data";
import { Reveal } from "./Reveal";

function parseStatValue(raw: string): { prefix: string; target: number; suffix: string; decimals: number } {
  const match = raw.match(/^([^0-9]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
  if (!match) return { prefix: "", target: 0, suffix: raw, decimals: 0 };
  const num = match[2];
  return {
    prefix: match[1],
    target: Number(num),
    suffix: match[3],
    decimals: num.includes(".") ? num.split(".")[1].length : 0,
  };
}

function AnimatedStat({ value, label, icon }: { value: string; label: string; icon: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const parsed = parseStatValue(value);
  const [display, setDisplay] = useState(value);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || parsed.target === 0) {
      setDisplay(value);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [parsed.target, value]);

  useEffect(() => {
    if (!started) return;
    const duration = 1100;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = parsed.target * eased;
      setDisplay(
        `${parsed.prefix}${current.toFixed(parsed.decimals)}${parsed.suffix}`,
      );
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDisplay(value);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [parsed.decimals, parsed.prefix, parsed.suffix, parsed.target, started, value]);

  return (
    <div ref={ref} className="stat-item">
      <span className="stat-icon" aria-hidden>
        {icon}
      </span>
      <strong>{display}</strong>
      <span>{label}</span>
    </div>
  );
}

export function StatsGrid() {
  return (
    <section className="stats-grid-section" id="stats">
      <div className="section-inner">
        <Reveal>
          <div className="stats-grid">
            {STATS_GRID.map((stat) => (
              <AnimatedStat
                key={stat.label}
                icon={stat.icon}
                value={stat.value}
                label={stat.label}
              />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
