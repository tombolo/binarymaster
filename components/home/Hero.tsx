import { HERO_STATS } from "./data";
import { Counter } from "./Counter";
import { TradeCard } from "./TradeCard";
import { MediaFrame } from "./MediaFrame";
import { ScrollReveal } from "./ScrollReveal";
import { ScrollLink } from "./ScrollLink";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-grid-bg" />

      <ScrollReveal variant="left" className="hero-content" duration={0.9}>
        <div className="hero-badge">
          <span className="live-dot" /> Live Markets Open
        </div>
        <h1>
          Trade Binary.
          <br />
          <em>Win Bigger.</em>
          <br />
          Every Second.
        </h1>
        <p>
          Earn up to <strong style={{ color: "var(--gold)" }}>95% returns</strong> on 250+ global assets in as little as 60 seconds. The world&apos;s most intuitive binary options platform — built for winners.
        </p>
        <div className="hero-actions">
          <ScrollLink href="#cta" className="btn-hero">
            Start Trading Free →
          </ScrollLink>
          <ScrollLink href="#platform" className="btn-demo">
            Try Demo $10,000
          </ScrollLink>
        </div>
        <div className="hero-stats-panel">
          <div className="hero-stats">
            {HERO_STATS.map((s, i) => (
              <div key={s.label} className="hero-stat-item" style={{ animationDelay: `${i * 0.12}s` }}>
                <div className="hero-stat-val">
                  <Counter
                    target={s.val}
                    suffix={s.suf}
                    format={s.compact ? "compact" : "full"}
                    duration={s.val >= 1000000 ? 2800 : 2000}
                    delay={i * 180}
                  />
                </div>
                <div className="hero-stat-label" style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ScrollReveal>

      <div className="hero-visual-stack">
        <div className="hero-visual-image">
          <ScrollReveal variant="zoom" delay={120} duration={1}>
            <MediaFrame
              src="/forextrading.png"
              alt="Forex trading — global markets at your fingertips"
              variant="hero"
              priority
              className="media-frame--forex"
            />
          </ScrollReveal>
        </div>
        <ScrollReveal variant="up" delay={260} className="hero-trade-wrap">
          <TradeCard />
        </ScrollReveal>
      </div>
    </section>
  );
}
