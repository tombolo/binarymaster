import Link from "next/link";
import { BRAND_NAME, SUPPORT_EMAIL, SUPPORT_WHATSAPP } from "@/lib/brand";
import { FOOTER_LINKS } from "./data";
import { LogoMark, LogoWordmark } from "./Logo";
import { ScrollLink } from "./ScrollLink";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer" id="contact">
      <div className="footer-inner">
        <ScrollLink href="#top" className="footer-brand">
          <LogoMark size={36} />
          <LogoWordmark />
        </ScrollLink>

        <nav className="footer-nav" aria-label="Footer">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.label} href={link.href} className="footer-link">
              {link.label}
            </Link>
          ))}
          {SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="footer-link">
              Email support
            </a>
          ) : null}
          {SUPPORT_WHATSAPP ? (
            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, "")}`}
              className="footer-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          ) : null}
        </nav>

        <p className="footer-copy">© {year} {BRAND_NAME}</p>
        <p className="footer-disclaimer">
          Trading involves risk. Only trade with capital you can afford to lose.
        </p>
      </div>
    </footer>
  );
}
