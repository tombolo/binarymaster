import { MediaFrame } from "./MediaFrame";
import { ScrollReveal } from "./ScrollReveal";
import { ScrollLink } from "./ScrollLink";

const HIGHLIGHTS = [
  { label: "Live charts", value: "Real-time" },
  { label: "Execution", value: "< 50ms" },
  { label: "Payout", value: "Up to 95%" },
];

export function PlatformShowcase() {
  return (
    <section id="signals" className="showcase-section">
      <div className="showcase-inner">
        <ScrollReveal variant="left" className="showcase-visual">
          <MediaFrame
            src="/hands.png"
            alt="Trading charts and market data in your hands"
            variant="wide"
            className="media-frame--hands"
          />
          <div className="showcase-float-card">
            <span className="showcase-float-label">Live signal</span>
            <strong>BTC/USD ▲ +2.34%</strong>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="right" delay={120} className="showcase-copy">
          <div className="section-label">Next-Gen Platform</div>
          <h2 className="showcase-title">
            Your edge,
            <br />
            <em>in your hands</em>
          </h2>
          <p className="showcase-desc">
            Professional-grade charts, instant execution, and crystal-clear signals — designed so every trade feels fast, focused, and in control.
          </p>
          <div className="showcase-highlights">
            {HIGHLIGHTS.map((h) => (
              <div className="showcase-pill" key={h.label}>
                <span>{h.label}</span>
                <strong>{h.value}</strong>
              </div>
            ))}
          </div>
          <ScrollLink href="#platform" className="btn-hero showcase-cta">
            Explore the platform →
          </ScrollLink>
        </ScrollReveal>
      </div>
    </section>
  );
}
