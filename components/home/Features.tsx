import Image from "next/image";
import everythingImg from "@/public/everything.png";
import { FEATURES } from "./data";
import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";

export function Features() {
  return (
    <section id="education" className="features-section">
      <div className="features-intro">
        <ScrollReveal variant="left" className="features-intro-copy">
          <div className="section-label">Why Pass Trades</div>
          <div className="section-title">
            Everything You Need
            <br />
            to Trade Smart
          </div>
          <div className="section-sub">
            Professional-grade tools, institutional security, and zero compromise on speed or reliability.
          </div>
        </ScrollReveal>
        <ScrollReveal variant="right" delay={160} className="features-intro-visual">
          <div className="features-showcase-wrap">
            <div className="features-showcase-glow" aria-hidden />
            <Image
              src={everythingImg}
              alt="Trading success — growth, payouts, and smart strategy"
              width={560}
              height={420}
              sizes="(max-width: 900px) 100vw, 42vw"
              unoptimized
              className="features-showcase-img"
            />
          </div>
        </ScrollReveal>
      </div>

      <StaggerReveal className="features-grid" stagger={70}>
        {FEATURES.map((f, i) => (
          <StaggerItem key={f.t} index={i}>
            <div className="feature-card">
              <div className="feature-icon">{f.icon}</div>
              <div className="feature-title">{f.t}</div>
              <div className="feature-desc">{f.d}</div>
            </div>
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
