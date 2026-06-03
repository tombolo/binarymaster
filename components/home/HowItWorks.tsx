import { STEPS } from "./data";
import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";

export function HowItWorks() {
  return (
    <section id="platform" className="how-section">
      <ScrollReveal variant="up" className="text-center">
        <div className="section-label">Get Started in Minutes</div>
        <div className="section-title">How It Works</div>
        <div className="section-sub centered">Four simple steps stand between you and your first profitable trade.</div>
      </ScrollReveal>
      <StaggerReveal className="steps-grid" stagger={100}>
        {STEPS.map((s, i) => (
          <StaggerItem key={s.num} index={i}>
            <div className="step-card">
              <div className="step-num">{s.num}</div>
              <div className="step-title">{s.title}</div>
              <div className="step-desc">{s.desc}</div>
            </div>
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
