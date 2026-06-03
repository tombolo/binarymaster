import { FAQS } from "./data";
import { FaqItem } from "./FaqItem";
import { ScrollReveal } from "./ScrollReveal";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";

export function FaqSection() {
  return (
    <section id="faq" className="faq-section">
      <ScrollReveal variant="up" className="text-center">
        <div className="section-label">Got Questions?</div>
        <div className="section-title">
          Frequently Asked
          <br />
          Questions
        </div>
      </ScrollReveal>
      <StaggerReveal className="faq-list" stagger={60}>
        {FAQS.map((f, i) => (
          <StaggerItem key={f.q} index={i}>
            <FaqItem q={f.q} a={f.a} />
          </StaggerItem>
        ))}
      </StaggerReveal>
    </section>
  );
}
