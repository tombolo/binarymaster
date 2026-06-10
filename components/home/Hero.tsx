import Link from "next/link";
import { HERO_PILLS } from "./data";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden />

      <div className="hero-inner">
        <div className="hero-badge">
          <span className="hero-badge-icon" aria-hidden>🔥</span>
          Over 1 million traders and counting
        </div>

        <h1 className="hero-title">
          Trading Made Easy,
          <br />
          <span className="hero-title-gradient">Trade Smart</span>
        </h1>

        <p className="hero-sub">
          Trade 100+ assets worldwide with lightning execution and up to 95% returns.
          Start with as little as <strong>KSh 10</strong>.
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
