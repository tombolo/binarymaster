import { ASSETS } from "./data";
import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";
import { MediaFrame } from "./MediaFrame";

export function MarketsSection() {
  return (
    <section id="markets" className="markets-section">
      <div className="markets-layout">
        <ScrollReveal variant="left" className="markets-copy">
          <div className="section-label">What You Can Trade</div>
          <div className="section-title">
            250+ Assets at
            <br />
            Your Fingertips
          </div>
          <div className="section-sub">
            From major forex pairs to exotic cryptos, indices, and commodities — trade everything from one powerful dashboard.
          </div>
        </ScrollReveal>

        <ScrollReveal variant="right" delay={140} className="markets-visual">
          <MediaFrame
            src="/assets.png"
            alt="Global markets — forex, crypto, stocks, and commodities"
            variant="card"
            className="media-frame--assets"
          />
        </ScrollReveal>
      </div>

      <StaggerReveal className="assets-grid" stagger={80}>
        {ASSETS.map((a, i) => (
          <StaggerItem key={a.label} index={i}>
            <div className="asset-card">
              <div className="asset-icon">{a.icon}</div>
              <div className="asset-label">{a.label}</div>
              <div className="asset-count">{a.count} instruments</div>
            </div>
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
