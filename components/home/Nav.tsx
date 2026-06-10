"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LogoMark, LogoText } from "./Logo";
import { ScrollLink } from "./ScrollLink";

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

  const actions = (
    <div className="nav-actions">
      <Link href="/login" className="nav-link-login" onClick={closeMenu}>
        Log in
      </Link>
      <Link href="/signup" className="btn-primary" onClick={closeMenu}>
        Get Started
      </Link>
    </div>
  );

  const mobileDrawer = (
    <>
      <div
        id="nav-menu"
        className={`nav-drawer${open ? " is-open" : ""}`}
        aria-hidden={!open}
      >
        {actions}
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
      <nav className={`site-nav${open ? " nav-is-open" : ""}`}>
        <ScrollLink href="#top" className="nav-brand" onClick={closeMenu}>
          <LogoMark />
          <LogoText />
        </ScrollLink>

        <div className="nav-actions nav-actions--desktop">{actions}</div>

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
