import Link from "next/link";
import { LogoMark } from "./Logo";

export function AppPromo() {
  return (
    <section className="app-promo">
      <div className="section-inner">
        <div className="app-promo-card">
          <div className="app-promo-visual" aria-hidden>
            <div className="phone-mock">
              <div className="phone-screen">
                <LogoMark size={28} />
                <span>CRYPTONIC HUB</span>
              </div>
              <span className="phone-download-badge">↓</span>
            </div>
          </div>

          <span className="app-promo-badge">⚡ Web App Available</span>
          <h2>Trade on the go</h2>
          <p>
            Access CRYPTONIC HUB from any browser. Get a better trading experience on your mobile
            device.
          </p>
          <Link href="/signup" className="app-promo-btn">
            <span aria-hidden>↓</span>
            Start Trading
            <span aria-hidden>→</span>
          </Link>
          <div className="app-promo-features">
            <span>🛡 Secure</span>
            <span>·</span>
            <span>⚡ Lightweight</span>
            <span>·</span>
            <span>🔔 Push Alerts</span>
          </div>
        </div>
      </div>
    </section>
  );
}
