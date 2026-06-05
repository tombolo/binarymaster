import { FOOTER_LEGAL_LINKS } from "./data";
import { LogoMark, LogoWordmark } from "./Logo";
import { ScrollLink } from "./ScrollLink";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <ScrollLink href="#top" className="footer-logo-link">
            <LogoMark size={40} className="footer-logo-mark" />
            <LogoWordmark className="logo-wordmark footer-wordmark" />
          </ScrollLink>
          <p className="footer-tagline">
            Fast execution, global markets, and payouts up to 95% — built for traders who move
            with the market.
          </p>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© {year} Pass Trades. All rights reserved.</p>
          <nav className="footer-legal" aria-label="Legal">
            {FOOTER_LEGAL_LINKS.map((link, index) => (
              <span key={link.label} className="footer-legal-item">
                {index > 0 && <span className="footer-legal-sep" aria-hidden />}
                <ScrollLink href={link.href} className="footer-legal-link">
                  {link.label}
                </ScrollLink>
              </span>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
