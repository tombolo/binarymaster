import { FOOTER_LEGAL_LINKS, FOOTER_LINKS } from "./data";
import { LogoMark, LogoWordmark } from "./Logo";
import { ScrollLink } from "./ScrollLink";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-glow" aria-hidden />
      <div className="footer-accent-bar" aria-hidden />

      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <ScrollLink href="#top" className="footer-logo-link">
              <LogoMark size={44} className="footer-logo-mark" />
              <LogoWordmark className="logo-wordmark footer-wordmark" />
            </ScrollLink>
            <p className="footer-tagline">
              Fast execution, global markets, and payouts up to 95% — built for traders who move with the market.
            </p>
            <ScrollLink href="#cta" className="footer-cta-btn">
              Start Trading Free →
            </ScrollLink>
          </div>

          <nav className="footer-nav" aria-label="Site links">
            <p className="footer-nav-label">Explore</p>
            <ul className="footer-link-grid">
              {FOOTER_LINKS.map((link) => (
                <li key={link.label}>
                  <ScrollLink href={link.href}>{link.label}</ScrollLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer-divider" aria-hidden />

        <div className="footer-bottom">
          <p className="footer-copy">© {year} Pass Trades. All rights reserved.</p>
          <div className="footer-legal-links">
            {FOOTER_LEGAL_LINKS.map((link, i) => (
              <span key={link.label} className="footer-legal-item">
                {i > 0 ? <span className="footer-legal-dot" aria-hidden>·</span> : null}
                <ScrollLink href={link.href}>{link.label}</ScrollLink>
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
