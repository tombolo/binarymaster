"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LogoMark, LogoText } from "./Logo";
import { ScrollLink } from "./ScrollLink";

const NAV_LINKS = [
  { href: "#platform", label: "Platform" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#stats", label: "Why us" },
] as const;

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
      <aside
        id="nav-menu"
        className={`nav-drawer${open ? " is-open" : ""}`}
        aria-hidden={!open}
        aria-label="Site menu"
      >
        <div className="nav-drawer-head">
          <Link href="/" className="nav-drawer-brand" onClick={closeMenu}>
            <LogoMark size={36} />
            <LogoText />
          </Link>
          <button
            type="button"
            className="nav-drawer-close"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            ×
          </button>
        </div>

        <nav className="nav-drawer-links">
          {NAV_LINKS.map((link) => (
            <ScrollLink
              key={link.href}
              href={link.href}
              className="nav-drawer-link"
              onClick={closeMenu}
            >
              {link.label}
            </ScrollLink>
          ))}
        </nav>

        <div className="nav-drawer-actions">
          <Link href="/login" className="nav-drawer-login" onClick={closeMenu}>
            Log in
          </Link>
          <Link href="/signup" className="btn-primary nav-drawer-cta" onClick={closeMenu}>
            Get Started
          </Link>
        </div>
      </aside>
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
      <nav className={`site-nav${open ? " nav-is-open" : ""}`}>
        <ScrollLink href="#top" className="nav-brand" onClick={closeMenu}>
          <LogoMark size={36} />
          <LogoText />
        </ScrollLink>

        <div className="nav-links nav-links--desktop">
          {NAV_LINKS.map((link) => (
            <ScrollLink key={link.href} href={link.href} className="nav-link">
              {link.label}
            </ScrollLink>
          ))}
        </div>

        <div className="nav-actions nav-actions--desktop">
          <Link href="/login" className="nav-link-login">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary">
            Get Started
          </Link>
        </div>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="nav-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      {mounted ? createPortal(mobileDrawer, document.body) : null}
    </>
  );
}
