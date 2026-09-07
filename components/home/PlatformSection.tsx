"use client";

import { PLATFORM_FEATURES } from "./data";
import { Reveal } from "./Reveal";

export function PlatformSection() {
  return (
    <section className="platform-section" id="platform">
      <div className="section-inner">
        <Reveal>
          <p className="section-eyebrow">PLATFORM</p>
          <h2 className="section-title">Built for serious traders</h2>
        </Reveal>

        <div className="feature-grid">
          {PLATFORM_FEATURES.map((feature, index) => (
            <Reveal key={feature.title} delayMs={index * 60} as="article" className="feature-card">
              <span className="feature-icon" style={{ background: feature.iconBg }}>
                {feature.icon}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.desc}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
