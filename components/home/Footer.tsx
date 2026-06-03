import { FOOTER_COLUMNS, FOOTER_LEGAL_LINKS, NAV_LINKS } from "./data";
import { LogoMark, LogoWordmark } from "./Logo";
import { ScrollLink } from "./ScrollLink";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-accent-bar" aria-hidden />

      <div className="footer-inner">
        <div id="legal" className="risk-warning">
          <span className="risk-warning-icon" aria-hidden>
            ⚠
          </span>
          <p>
            <strong>Risk Warning:</strong> Binary options trading involves significant risk of loss and is not suitable for all investors. Past performance is not indicative of future results. Only trade with capital you can afford to lose. Please ensure you fully understand the risks before trading.
          </p>
        </div>

        <div className="footer-main">
          <div className="footer-brand">
            <ScrollLink href="#top" className="footer-logo-link">
              <LogoMark size={40} className="footer-logo-mark" />
              <LogoWordmark className="logo-wordmark footer-wordmark" />
            </ScrollLink>
            <p className="footer-tagline">
              Trade smarter with Pass Trades — fast execution, global markets, and payouts up to 95%.
            </p>
            <nav className="footer-quick-nav" aria-label="Quick links">
              {NAV_LINKS.map((link) => (
                <ScrollLink key={link.label} href={link.href} className="footer-pill">
                  {link.label}
                </ScrollLink>
              ))}
            </nav>
          </div>

          <div className="footer-columns">
            {FOOTER_COLUMNS.map((col) => (
              <div className="footer-col" key={col.title}>
                <h4>{col.title}</h4>
                <ul className="footer-link-list">
                  {col.links.map((link) => (
                    <li key={`${col.title}-${link.label}`}>
                      <ScrollLink href={link.href}>{link.label}</ScrollLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© {new Date().getFullYear()} Pass Trades Ltd. All rights reserved.</p>
          <div className="footer-legal-links">
            {FOOTER_LEGAL_LINKS.map((link) => (
              <ScrollLink key={link.label} href={link.href}>
                {link.label}
              </ScrollLink>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
