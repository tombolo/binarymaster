import Link from "next/link";
import { HERO_PILLS } from "./data";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden />
      <div className="hero-grid" aria-hidden />

      <div className="hero-inner">
        <p className="hero-eyebrow">Crypto trading command center</p>

        <h1 className="hero-title">
          <span className="hero-title-line">Welcome to</span>
          <span className="hero-title-brand">NAOPRO BINARY</span>
        </h1>

        <p className="hero-sub">
          Lightning execution, live digit analytics, and seamless M-Pesa deposits. Start with as
          little as <strong>$5</strong>.
        </p>

        <div className="hero-actions">
          <Link href="/signup" className="btn-hero">
            Get Started
            <span aria-hidden>→</span>
          </Link>
          <Link href="/login" className="btn-ghost">
            Log in
          </Link>
        </div>

        <div className="hero-pills">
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
