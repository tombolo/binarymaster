"use client";

import { TESTIMONIALS } from "./data";
import { Reveal } from "./Reveal";
import { Stars } from "./Stars";

export function Testimonials() {
  return (
    <section className="testimonials-section" id="about">
      <div className="section-inner">
        <Reveal>
          <p className="section-eyebrow">WALL OF LOVE</p>
          <h2 className="section-title">What traders say</h2>
        </Reveal>

        <div className="testimonials-grid">
          {TESTIMONIALS.map((t, index) => (
            <Reveal key={t.name} delayMs={index * 70} as="article" className="testimonial-card">
              <Stars n={t.stars} />
              <p className="testimonial-quote">&ldquo;{t.text}&rdquo;</p>
              <div className="testimonial-author">
                <span className="testimonial-avatar">{t.avatar}</span>
                <div>
                  <strong>{t.name}</strong>
                  <span>{t.location}</span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
