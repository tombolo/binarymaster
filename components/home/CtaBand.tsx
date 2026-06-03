import Image from "next/image";
import { ScrollReveal } from "./ScrollReveal";
import { ScrollLink } from "./ScrollLink";

export function CtaBand() {
  return (
    <div id="cta" className="cta-section">
      <div className="cta-bg-image" aria-hidden>
        <Image src="/image.png" alt="" fill sizes="100vw" className="cta-bg-img" unoptimized />
      </div>
      <div className="cta-overlay" aria-hidden />
      <ScrollReveal variant="up" className="cta-content">
        <h2>
          Ready to Start
          <br />
          <em>Winning?</em>
        </h2>
        <p>Join 2.4 million traders earning up to 95% per trade. Get started with a $100 deposit or practice free with $10,000 demo.</p>
        <div className="cta-actions">
          <ScrollLink href="#contact" className="btn-hero">
            Open Live Account
          </ScrollLink>
          <ScrollLink href="#platform" className="btn-demo">
            Try Demo First
          </ScrollLink>
        </div>
      </ScrollReveal>
    </div>
  );
}
