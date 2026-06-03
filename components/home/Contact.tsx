import { CONTACT_METHODS } from "./data";
import { ScrollReveal } from "./ScrollReveal";

const SOCIAL = ["𝕏", "in", "📘", "📸"];

export function Contact() {
  return (
    <section id="contact">
      <ScrollReveal variant="up">
        <div className="section-label">Get In Touch</div>
        <div className="section-title">We&apos;re Here to Help</div>
      </ScrollReveal>
      <div className="contact-grid">
        <ScrollReveal variant="left" delay={80} className="contact-info">
          <h3>Support & Enquiries</h3>
          <p>
            Our expert support team is available around the clock — 24/7, 365 days a year. Whether you need trading help, account support, or have a general inquiry, we&apos;re always one message away.
          </p>
          {CONTACT_METHODS.map((c) => (
            <div className="contact-method" key={c.label}>
              <span className="contact-method-icon">{c.icon}</span>
              <div>
                <div className="contact-method-label">{c.label}</div>
                <div className="contact-method-val">{c.val}</div>
              </div>
            </div>
          ))}
          <div className="social-row">
            {SOCIAL.map((s, i) => (
              <button type="button" className="social-btn" key={i}>
                {s}
              </button>
            ))}
          </div>
        </ScrollReveal>
        <ScrollReveal variant="right" delay={160}>
          <div className="trade-card contact-form-card">
            <div className="section-label" style={{ marginBottom: "20px" }}>
              Send a Message
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input className="form-input" placeholder="John" />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input className="form-input" placeholder="Doe" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" placeholder="john@example.com" />
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <input className="form-input" placeholder="How can we help you?" />
            </div>
            <div className="form-group">
              <label className="form-label">Message</label>
              <textarea className="form-input" placeholder="Tell us more about your inquiry..." />
            </div>
            <button type="button" className="btn-submit">
              Send Message →
            </button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
