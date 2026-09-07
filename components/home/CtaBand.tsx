"use client";

import Link from "next/link";
import { Reveal } from "./Reveal";

export function CtaBand() {
  return (
    <section className="cta-section" id="cta">
      <div className="section-inner">
        <Reveal>
          <div className="cta-card">
            <h2>Ready to start earning?</h2>
            <p>
              Join a million traders worldwide. Create your free account in under 60 seconds.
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
