"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NAV_LINKS } from "./data";
import { LogoMark, LogoText } from "./Logo";
import { ScrollLink } from "./ScrollLink";

function NavMenuItems({ onNavigate }: { onNavigate: () => void }) {
  return (
    <>
      <ul className="nav-links">
        {NAV_LINKS.map((link) => (
          <li key={link.label}>
            <ScrollLink href={link.href} onClick={onNavigate}>
              {link.label}
            </ScrollLink>
          </li>
        ))}
      </ul>

      <div className="nav-cta">
        <Link href="/login" className="btn-outline" onClick={onNavigate}>
          Login
        </Link>
        <Link href="/signup" className="btn-primary" onClick={onNavigate}>
          Start Trading
        </Link>
      </div>
    </>
  );
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 900) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const closeMenu = () => setOpen(false);

  const mobileDrawer = (
    <>
      <div
        id="nav-menu"
        className={`nav-menu nav-menu--drawer${open ? " is-open" : ""}`}
        aria-hidden={!open}
      >
        <NavMenuItems onNavigate={closeMenu} />
      </div>

      <button
        type="button"
        className={`nav-backdrop${open ? " is-visible" : ""}`}
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        onClick={closeMenu}
      />
    </>
  );

  return (
    <>
      <nav className={open ? "nav-is-open" : ""}>
        <ScrollLink href="#top" className="logo" onClick={closeMenu}>
          <LogoMark />
          <div>
            <LogoText />
          </div>
        </ScrollLink>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="nav-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="nav-toggle-bar" />
          <span className="nav-toggle-bar" />
          <span className="nav-toggle-bar" />
        </button>

        <div className="nav-menu nav-menu--inline">
          <NavMenuItems onNavigate={closeMenu} />
        </div>
      </nav>

      {mounted ? createPortal(mobileDrawer, document.body) : null}
    </>
  );
}
