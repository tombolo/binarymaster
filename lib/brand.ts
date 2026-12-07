/**
 * Display brand — driven by NEXT_PUBLIC_* env vars so each Vercel project
 * can white-label without code changes. Fallbacks are for local dev only.
 */

function readPublic(name: string): string {
  const value = process.env[name]?.trim();
  return value || "";
}

function stripProtocol(hostOrUrl: string): string {
  return hostOrUrl
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "")
    .trim();
}

function splitBrandName(name: string): { primary: string; accent: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return { primary: parts[0]!, accent: parts.slice(1).join(" ") };
  }
  return { primary: name.trim() || "TRADE", accent: "" };
}

const FALLBACK_NAME = "Binary Master";
const FALLBACK_TAGLINE = "Master every market move";
const FALLBACK_DOMAIN = "localhost:3000";

const resolvedName = readPublic("NEXT_PUBLIC_BRAND_NAME") || FALLBACK_NAME;
const derived = splitBrandName(resolvedName);

/** Full brand display name (e.g. "ACME TRADING"). */
export const BRAND_NAME = resolvedName;

/** Short first word for logo/hero (optional env, else derived from name). */
export const BRAND_PRIMARY =
  readPublic("NEXT_PUBLIC_BRAND_PRIMARY") || derived.primary;

/** Second word / accent for logo/hero (optional env, else derived from name). */
export const BRAND_ACCENT =
  readPublic("NEXT_PUBLIC_BRAND_ACCENT") || derived.accent;

export const BRAND_TAGLINE =
  readPublic("NEXT_PUBLIC_BRAND_TAGLINE") || FALLBACK_TAGLINE;

/** Hostname only (no protocol), e.g. example.com or www.example.com */
export const BRAND_DOMAIN =
  stripProtocol(readPublic("NEXT_PUBLIC_BRAND_DOMAIN")) || FALLBACK_DOMAIN;

/** Optional absolute or site-relative logo URL for UI. */
export const BRAND_LOGO_URL = readPublic("NEXT_PUBLIC_BRAND_LOGO_URL");

export const SUPPORT_EMAIL = readPublic("NEXT_PUBLIC_SUPPORT_EMAIL");
export const SUPPORT_WHATSAPP = readPublic("NEXT_PUBLIC_SUPPORT_WHATSAPP");

/** Initials for the default logo mark (e.g. "CH"). */
export const BRAND_INITIALS = (() => {
  const primary = BRAND_PRIMARY.trim();
  const accent = BRAND_ACCENT.trim();
  if (primary && accent) {
    return `${primary[0] ?? ""}${accent[0] ?? ""}`.toUpperCase();
  }
  const words = BRAND_NAME.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
  }
  return (BRAND_NAME.slice(0, 2) || "TS").toUpperCase();
})();

/** Canonical https origin for metadata / absolute links. */
export function getBrandSiteUrl(): string {
  const fromEnv = readPublic("SITE_URL") || readPublic("NEXT_PUBLIC_SITE_URL");
  if (fromEnv) {
    const stripped = stripProtocol(fromEnv);
    return fromEnv.startsWith("http") ? fromEnv.replace(/\/$/, "") : `https://${stripped}`;
  }
  if (BRAND_DOMAIN.startsWith("localhost")) {
    return `http://${BRAND_DOMAIN}`;
  }
  return `https://${BRAND_DOMAIN}`;
}

export function getBrandDescription(): string {
  return `${BRAND_NAME} — ${BRAND_TAGLINE}. Lightning execution, M-Pesa deposits, and flexible trading tools.`;
}
