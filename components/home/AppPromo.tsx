"use client";

import Link from "next/link";
import { BRAND_ACCENT, BRAND_NAME, BRAND_PRIMARY } from "@/lib/brand";
import { LogoMark } from "./Logo";
import { Reveal } from "./Reveal";

export function AppPromo() {
  return (
    <section className="app-promo">
      <div className="section-inner">
        <Reveal>
          <div className="app-promo-card">
            <div className="app-promo-visual" aria-hidden>
              <div className="phone-mock phone-mock--float">
                <div className="phone-screen">
                  <LogoMark size={28} />
                  <span className="phone-brand">
                    <span>{BRAND_PRIMARY}</span>
                    {BRAND_ACCENT ? <span>{BRAND_ACCENT}</span> : null}
                  </span>
                </div>
                <span className="phone-download-badge">↓</span>
              </div>
            </div>

            <span className="app-promo-badge">⚡ Web App Available</span>
            <h2>Trade on the go</h2>
            <p>
              Access {BRAND_NAME} from any browser. Get a better trading experience on your mobile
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
        </Reveal>
      </div>
    </section>
  );
}
