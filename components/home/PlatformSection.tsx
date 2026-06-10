import { PLATFORM_FEATURES } from "./data";

export function PlatformSection() {
  return (
    <section className="platform-section" id="platform">
      <div className="section-inner">
        <p className="section-eyebrow">PLATFORM</p>
        <h2 className="section-title">Built for serious traders</h2>

        <div className="feature-grid">
          {PLATFORM_FEATURES.map((feature) => (
            <article key={feature.title} className="feature-card">
              <span className="feature-icon" style={{ background: feature.iconBg }}>
                {feature.icon}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
