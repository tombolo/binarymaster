import { MediaFrame } from "./MediaFrame";
import { ScrollReveal } from "./ScrollReveal";
import { LiveTradeCard } from "./LiveTradeCard";

const STREAM_TICKER = [
  { pair: "EUR/USD", val: "1.0843", up: true },
  { pair: "BTC/USD", val: "67,841", up: true },
  { pair: "GOLD", val: "2,341", up: true },
  { pair: "ETH/USD", val: "3,421", up: true },
  { pair: "GBP/USD", val: "1.2765", up: false },
];

export function HeroLiveStage() {
  const tickerItems = [...STREAM_TICKER, ...STREAM_TICKER];

  return (
    <ScrollReveal variant="right" delay={100} className="hero-live-stage-wrap">
      <div className="hero-live-stage">
        <div className="hero-live-header">
          <span className="hero-live-tag">
            <span className="live-dot" />
            Live market stream
          </span>
          <span className="hero-live-sync">● Connected · Real-time</span>
        </div>

        <div className="hero-live-ticker" aria-hidden>
          <div className="hero-live-ticker-track">
            {tickerItems.map((t, i) => (
              <span className="hero-live-tick" key={`${t.pair}-${i}`}>
                <span className="hero-live-tick-pair">{t.pair}</span>
                <span className="hero-live-tick-val">{t.val}</span>
                <span className={t.up ? "hero-live-tick-up" : "hero-live-tick-dn"}>
                  {t.up ? "▲" : "▼"}
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="hero-visual-stack">
          <div className="hero-live-glow" aria-hidden />
          <div className="hero-live-scan" aria-hidden />
          <div className="hero-live-ring" aria-hidden />

          <div className="hero-visual-image">
            <MediaFrame
              src="/forextrading.png"
              alt="Forex trading — global markets at your fingertips"
              variant="hero"
              priority
              className="media-frame--forex"
            />
          </div>

          <div className="hero-trade-wrap">
            <LiveTradeCard />
          </div>
        </div>
      </div>
    </ScrollReveal>
  );
}
