import Link from "next/link";
import { FOOTER_LEGAL_LINKS, FOOTER_LINKS } from "./data";
import { LogoMark, LogoWordmark } from "./Logo";
import { ScrollLink } from "./ScrollLink";

const FOOTER_ACCOUNT_LINKS = [
  { label: "Create account", href: "/signup" },
  { label: "Log in", href: "/login" },
  { label: "Open live account", href: "/signup" },
];

const FOOTER_TRUST = [
  { value: "95%", label: "Max payout" },
  { value: "24/7", label: "Support" },
  { value: "<50ms", label: "Execution" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-glow" aria-hidden />
      <div className="footer-inner">
        <div className="footer-main">
          <div className="footer-brand">
            <ScrollLink href="#top" className="footer-logo-link">
              <LogoMark size={44} className="footer-logo-mark" />
              <LogoWordmark className="logo-wordmark footer-wordmark" />
            </ScrollLink>
            <p className="footer-tagline">
              Fast execution, global markets, and payouts up to 95% — built for traders who move
              with the market.
            </p>
            <Link href="/signup" className="footer-cta-btn">
              Start trading free
            </Link>
          </div>

          <div className="footer-columns">
            <div className="footer-col">
              <h3 className="footer-col-title">Platform</h3>
              <ul className="footer-links">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.label}>
                    <ScrollLink href={link.href} className="footer-link">
                      {link.label}
                    </ScrollLink>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-col">
              <h3 className="footer-col-title">Account</h3>
              <ul className="footer-links">
                {FOOTER_ACCOUNT_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="footer-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-col footer-col--support">
              <h3 className="footer-col-title">Support</h3>
              <p className="footer-support-text">
                Expert help around the clock — trading, accounts, and platform questions.
              </p>
              <ScrollLink href="#contact" className="footer-link footer-link--accent">
                Contact support →
              </ScrollLink>
              <div className="footer-trust">
                {FOOTER_TRUST.map((item) => (
                  <div className="footer-trust-item" key={item.label}>
                    <strong>{item.value}</strong>
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© {year} Pass Trades. All rights reserved.</p>
          <p className="footer-disclaimer">
            Trading involves risk. Only trade with capital you can afford to lose.
          </p>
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
