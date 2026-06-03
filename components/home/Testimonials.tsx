import { TESTIMONIALS } from "./data";
import { Stars } from "./Stars";
import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";

export function Testimonials() {
  return (
    <section id="about" className="testimonials-section">
      <ScrollReveal variant="up" className="text-center">
        <div className="section-label">Real Traders, Real Results</div>
        <div className="section-title">What Our Traders Say</div>
        <div className="section-sub centered">
          Thousands of traders globally trust Pass Trades with their investments — and their results speak for themselves.
        </div>
      </ScrollReveal>
      <StaggerReveal className="testimonials-grid" stagger={120}>
        {TESTIMONIALS.map((t, i) => (
          <StaggerItem key={t.name} index={i}>
            <div className="tcard">
              <div className="tcard-top">
                <div className="tcard-user">
                  <div className="avatar">{t.avatar}</div>
                  <div>
                    <div className="tcard-name">{t.name}</div>
                    <div className="tcard-role">{t.role}</div>
                  </div>
                </div>
                <div className="profit-badge">{t.profit}</div>
              </div>
              <Stars n={t.stars} />
              <div className="tcard-text">{t.text}</div>
            </div>
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
