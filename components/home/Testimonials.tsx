import { TESTIMONIALS } from "./data";
import { Stars } from "./Stars";

export function Testimonials() {
  return (
    <section className="testimonials-section" id="about">
      <div className="section-inner">
        <p className="section-eyebrow">WALL OF LOVE</p>
        <h2 className="section-title">What traders say</h2>

        <div className="testimonials-grid">
          {TESTIMONIALS.map((t) => (
            <article key={t.name} className="testimonial-card">
              <Stars n={t.stars} />
              <p className="testimonial-quote">&ldquo;{t.text}&rdquo;</p>
              <div className="testimonial-author">
                <span className="testimonial-avatar">{t.avatar}</span>
                <div>
                  <strong>{t.name}</strong>
                  <span>{t.location}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
