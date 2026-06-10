import Link from "next/link";

export function CtaBand() {
  return (
    <section className="cta-section" id="cta">
      <div className="section-inner">
        <div className="cta-card">
          <h2>Ready to start earning?</h2>
          <p>
            Join a million traders worldwide. Create your free account in under 60 seconds.
          </p>
          <div className="cta-actions">
            <Link href="/signup" className="cta-btn-primary">
              Create Free Account <span aria-hidden>→</span>
            </Link>
            <Link href="/signup" className="cta-btn-secondary">
              Try Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
