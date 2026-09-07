"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { HERO_PILLS } from "./data";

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

      <div className="hero-inner">
        <p className="hero-eyebrow hero-anim" style={{ "--hero-delay": "0ms" } as CSSProperties}>
          <span className="hero-live-dot" aria-hidden />
          AI-powered execution · Live now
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
            NAOPRO BINARY
          </span>
        </h1>

        <p className="hero-sub hero-anim" style={{ "--hero-delay": "240ms" } as CSSProperties}>
          Lightning execution, live digit analytics, and seamless M-Pesa deposits. Start with as
          little as <strong>$5</strong>.
        </p>

        <div className="hero-actions hero-anim" style={{ "--hero-delay": "320ms" } as CSSProperties}>
          <Link href="/signup" className="btn-hero">
            Get Started
            <span aria-hidden>→</span>
          </Link>
          <Link href="/login" className="btn-ghost">
            Log in
          </Link>
        </div>

        <div className="hero-pills hero-anim" style={{ "--hero-delay": "400ms" } as CSSProperties}>
          {HERO_PILLS.map((pill) => (
            <span key={pill.label} className="hero-pill">
              {pill.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
