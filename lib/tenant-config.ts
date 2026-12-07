/**
 * Server-safe tenant / white-label runtime config.
 * Each published customer site should be a separate Vercel project with its own
 * MONGODB_DB_NAME, AUTH_SECRET, MPESA_*, and NEXT_PUBLIC_BRAND_* values.
 *
 * Never log secret values from this module.
 */

import {
  BRAND_DOMAIN,
  BRAND_NAME,
  BRAND_TAGLINE,
  getBrandSiteUrl,
} from "@/lib/brand";

function read(name: string): string {
  return process.env[name]?.trim() || "";
}

/**
 * Prefer SITE_URL / NEXT_PUBLIC_SITE_URL, then brand domain, then VERCEL_URL.
 * Used for docs and callback base derivation — M-Pesa still uses MPESA_CALLBACK_URL.
 */
export function getSiteUrl(): string {
  const explicit = read("SITE_URL") || read("NEXT_PUBLIC_SITE_URL");
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }

  const brandUrl = getBrandSiteUrl();
  if (BRAND_DOMAIN && BRAND_DOMAIN !== "localhost:3000") {
    return brandUrl;
  }

  const vercel = read("VERCEL_URL");
  if (vercel) {
    const host = vercel.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    return `https://${host}`;
  }

  return brandUrl;
}

/** Suggested M-Pesa STK callback path on this site's canonical host. */
export function getSuggestedMpesaCallbackUrl(): string {
  const base = getSiteUrl().replace(/\/$/, "");
  // Prefer www when brand domain is apex-style — Safaricom does not follow redirects.
  try {
    const url = new URL(base.startsWith("http") ? base : `https://${base}`);
    if (
      !url.hostname.startsWith("www.") &&
      !url.hostname.endsWith(".vercel.app") &&
      !url.hostname.startsWith("localhost")
    ) {
      url.hostname = `www.${url.hostname}`;
    }
    return `${url.origin}/api/payments/mpesa/callback`;
  } catch {
    return `${base}/api/payments/mpesa/callback`;
  }
}

export type TenantPublicSummary = {
  brandName: string;
  brandTagline: string;
  brandDomain: string;
  siteUrl: string;
  mongoDbNameSet: boolean;
  authSecretSet: boolean;
  mpesaConfigured: boolean;
};

/** Non-secret snapshot for diagnostics (booleans only for secrets). */
export function getTenantPublicSummary(): TenantPublicSummary {
  return {
    brandName: BRAND_NAME,
    brandTagline: BRAND_TAGLINE,
    brandDomain: BRAND_DOMAIN,
    siteUrl: getSiteUrl(),
    mongoDbNameSet: Boolean(read("MONGODB_DB_NAME")),
    authSecretSet: Boolean(read("AUTH_SECRET")),
    mpesaConfigured: Boolean(
      read("MPESA_CONSUMER_KEY") &&
        read("MPESA_CONSUMER_SECRET") &&
        read("MPESA_CALLBACK_URL"),
    ),
  };
}

/**
 * Env vars operators must set per Vercel project for a new white-label site.
 * Documented for humans — not enforced at runtime.
 */
export const TENANT_REQUIRED_ENV = [
  "NEXT_PUBLIC_BRAND_NAME",
  "NEXT_PUBLIC_BRAND_TAGLINE",
  "NEXT_PUBLIC_BRAND_DOMAIN",
  "MONGODB_URI",
  "MONGODB_DB_NAME",
  "AUTH_SECRET",
  "MPESA_ENV",
  "MPESA_CONSUMER_KEY",
  "MPESA_CONSUMER_SECRET",
  "MPESA_CALLBACK_URL",
  "MPESA_SHORTCODE",
  "MPESA_PASSKEY",
] as const;
