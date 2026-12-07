"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { BRAND_ACCENT, BRAND_PRIMARY } from "@/lib/brand";
import { HERO_PILLS } from "./data";

const FLOATERS = [
  { x: "12%", y: "22%", delay: "0s", size: 4 },
  { x: "78%", y: "18%", delay: "1.2s", size: 3 },
  { x: "22%", y: "68%", delay: "2.1s", size: 5 },
  { x: "86%", y: "62%", delay: "0.6s", size: 3 },
  { x: "48%", y: "78%", delay: "1.8s", size: 4 },
  { x: "64%", y: "32%", delay: "2.8s", size: 2 },
  { x: "34%", y: "40%", delay: "0.9s", size: 3 },
  { x: "8%", y: "48%", delay: "3.2s", size: 2 },
];

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden />
      <div className="hero-glow hero-glow--secondary" aria-hidden />
      <div className="hero-grid" aria-hidden />
      <div className="hero-orbits" aria-hidden>
        <span className="hero-orbit hero-orbit--a" />
        <span className="hero-orbit hero-orbit--b" />
      </div>
      <div className="hero-floaters" aria-hidden>
        {FLOATERS.map((dot) => (
          <span
            key={`${dot.x}-${dot.y}`}
            className="hero-floater"
            style={
              {
                left: dot.x,
                top: dot.y,
                width: dot.size,
                height: dot.size,
                animationDelay: dot.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="hero-inner">
        <p className="hero-eyebrow hero-anim" style={{ "--hero-delay": "0ms" } as CSSProperties}>
          <span className="hero-live-dot" aria-hidden />
          Crypto markets · Live now
        </p>

        <h1 className="hero-title">
          <span
            className="hero-title-line hero-anim"
            style={{ "--hero-delay": "80ms" } as CSSProperties}
          >
            Precision in every tick
          </span>
          <span
            className="hero-title-brand hero-anim"
            style={{ "--hero-delay": "160ms" } as CSSProperties}
          >
            <span className="hero-brand-word">{BRAND_PRIMARY}</span>
            {BRAND_ACCENT ? <span className="hero-brand-accent">{BRAND_ACCENT}</span> : null}
          </span>
        </h1>

        <p className="hero-sub hero-anim" style={{ "--hero-delay": "240ms" } as CSSProperties}>
          One hub for lightning execution, live digit analytics, and M-Pesa deposits. Start with as
          little as <strong>$5</strong>.
        </p>

        <div className="hero-actions hero-anim" style={{ "--hero-delay": "320ms" } as CSSProperties}>
          <Link href="/signup" className="btn-hero btn-hero--shine">
            Get Started
            <span aria-hidden>→</span>
          </Link>
          <Link href="/login" className="btn-ghost">
            Log in
          </Link>
        </div>

        <div className="hero-pills hero-anim" style={{ "--hero-delay": "400ms" } as CSSProperties}>
          {HERO_PILLS.map((pill, index) => (
            <span
              key={pill.label}
              className="hero-pill"
              style={{ "--pill-delay": `${index * 90}ms` } as CSSProperties}
            >
              {pill.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
