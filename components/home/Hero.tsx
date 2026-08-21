import Link from "next/link";
import { HERO_PILLS } from "./data";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden />

      <div className="hero-inner">
        <div className="hero-badge">
          <span className="hero-badge-icon" aria-hidden>⚡</span>
          Crypto trading hub · 1M+ active traders
        </div>

        <h1 className="hero-title">
          <span className="hero-title-line">Welcome to</span>
          <span className="hero-title-brand">CRYPTONIC HUB</span>
        </h1>

        <p className="hero-sub">
          Your all-in-one trading command center — lightning execution, live digit analytics, and
          seamless M-Pesa deposits. Start with as little as <strong>KSh 10</strong>.
        </p>

        <div className="hero-actions">
          <Link href="/signup" className="btn-hero">
            Get Started — It&apos;s Free
            <span aria-hidden>→</span>
          </Link>
          <Link href="/signup" className="btn-ghost">
            <span className="btn-play-icon" aria-hidden>▶</span>
            Try Demo
          </Link>
        </div>

        <div className="hero-pills">
          {HERO_PILLS.map((pill) => (
            <span key={pill.label} className="hero-pill">
              <span aria-hidden>{pill.icon}</span>
              {pill.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
