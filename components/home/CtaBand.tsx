"use client";

import Link from "next/link";
import { BRAND_NAME } from "@/lib/brand";
import { Reveal } from "./Reveal";

export function CtaBand() {
  return (
    <section className="cta-section" id="cta">
      <div className="section-inner">
        <Reveal>
          <div className="cta-card">
            <h2>Ready to trade on {BRAND_NAME}?</h2>
            <p>
              Open your account in under 60 seconds and place your first trade from $5.
            </p>
            <div className="cta-actions">
              <Link href="/signup" className="cta-btn-primary">
                Get Started <span aria-hidden>→</span>
              </Link>
              <Link href="/login" className="cta-btn-secondary">
                Log in
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
