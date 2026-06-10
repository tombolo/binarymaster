import { STEPS } from "./data";

export function HowItWorks() {
  return (
    <section className="steps-section" id="how-it-works">
      <div className="section-inner">
        <p className="section-eyebrow">GET STARTED</p>
        <h2 className="section-title">Three steps to your first trade</h2>

        <div className="steps-list">
          {STEPS.map((step) => (
            <div key={step.num} className="step-block">
              <span className="step-num">{step.num}</span>
              <article className="step-card">
                <span className="step-icon">{step.icon}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
