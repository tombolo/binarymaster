import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";
import { MiniChart } from "./MiniChart";

const EXPERIENCE_CARDS = [
  {
    id: "featured",
    label: "All-in-one terminal",
    title: "One screen. Every market.",
    description: "Forex, crypto, indices, and commodities — live prices, charts, and one-click trades without switching tabs.",
    span: "exp-card--featured",
    stats: [
      { label: "Markets", value: "250+" },
      { label: "Payout", value: "95%" },
      { label: "Expiry", value: "60s" },
    ],
    tags: ["Live feed", "One-click trade"],
  },
  {
    id: "speed",
    label: "Execution",
    title: "Sub-50ms fills",
    description: "Orders hit the market before the candle closes — no re-quotes, no lag.",
    icon: "⚡",
    accent: "green",
    metric: "< 50ms",
  },
  {
    id: "signals",
    label: "Intelligence",
    title: "Smart signals",
    description: "AI-assisted alerts highlight high-probability setups on your watchlist.",
    icon: "📡",
    accent: "gold",
    metric: "80%+",
  },
  {
    id: "mobile",
    label: "Anywhere",
    title: "Trade on the go",
    description: "Full platform power on iOS and Android — same charts, same payouts.",
    icon: "📱",
    accent: "blue",
    metric: "24/7",
  },
];

export function TradingGallery() {
  return (
    <section id="gallery" className="gallery-section">
      <ScrollReveal variant="up" className="text-center gallery-header">
        <div className="section-label">Visual experience</div>
        <div className="section-title">
          Built for traders
          <br />
          who demand more
        </div>
        <div className="section-sub centered">
          A polished interface and pro-grade tools — designed in-house so you stay focused on the move, not the clutter.
        </div>
      </ScrollReveal>

      <StaggerReveal className="experience-grid" stagger={100}>
        {EXPERIENCE_CARDS.map((card, i) => (
          <StaggerItem key={card.id} index={i} className={card.span ?? ""}>
            {card.id === "featured" ? (
              <article className="exp-card exp-card--featured">
                <div className="exp-card-glow" aria-hidden />
                <div className="exp-card-grid-bg" aria-hidden />
                <div className="exp-card-body">
                  <div className="exp-card-copy">
                    <span className="exp-card-label">{card.label}</span>
                    <h3 className="exp-card-title">{card.title}</h3>
                    <p className="exp-card-desc">{card.description}</p>
                    <div className="exp-card-tags">
                      {card.tags?.map((tag) => (
                        <span key={tag} className="exp-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="exp-stats-row">
                      {card.stats?.map((s) => (
                        <div key={s.label} className="exp-stat">
                          <span className="exp-stat-val">{s.value}</span>
                          <span className="exp-stat-label">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="exp-card-visual">
                    <div className="exp-terminal">
                      <div className="exp-terminal-bar">
                        <span className="exp-dot exp-dot--r" />
                        <span className="exp-dot exp-dot--y" />
                        <span className="exp-dot exp-dot--g" />
                        <span className="exp-terminal-pair">EUR/USD</span>
                        <span className="exp-terminal-change">+0.12%</span>
                      </div>
                      <MiniChart />
                      <div className="exp-terminal-actions">
                        <span className="exp-btn exp-btn--call">CALL</span>
                        <span className="exp-btn exp-btn--put">PUT</span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ) : (
              <article className={`exp-card exp-card--${card.accent}`}>
                <div className="exp-card-icon-wrap">
                  <span className="exp-card-icon">{card.icon}</span>
                </div>
                <span className="exp-card-label">{card.label}</span>
                <h3 className="exp-card-title">{card.title}</h3>
                <p className="exp-card-desc">{card.description}</p>
                <div className="exp-card-metric">{card.metric}</div>
                <div className="exp-card-sparkline" aria-hidden>
                  <svg viewBox="0 0 120 32" className="exp-spark">
                    <path
                      d="M0 24 L20 18 L40 22 L60 12 L80 16 L100 8 L120 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </article>
            )}
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
