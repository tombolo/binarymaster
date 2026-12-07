export const DERIV_APP_ID = process.env.NEXT_PUBLIC_DERIV_APP_ID ?? "70344";

/** Legacy Binary/Deriv v3 socket (geo-restricted for some regions). */
export const DERIV_WS_URL_LEGACY = `wss://ws.derivws.com/websockets/v3?app_id=${DERIV_APP_ID}`;

/**
 * Current Options public market-data WebSocket (no auth).
 * @see https://developers.deriv.com/docs/options
 */
export const DERIV_WS_URL =
  process.env.DERIV_WS_URL?.trim() ||
  "wss://api.derivws.com/trading/v1/options/ws/public";

export const TICK_ANALYSIS_COUNT = 1000;

export const DEFAULT_SYMBOL = "1HZ10V";

/**
 * Optional absolute origin for Deriv proxy APIs (no trailing slash).
 * Use when developing from a geo-blocked network against a deployed Vercel region, e.g.
 * NEXT_PUBLIC_DERIV_API_BASE=https://www.your-brand-domain.com
 */
export function getDerivApiBase() {
  const raw = process.env.NEXT_PUBLIC_DERIV_API_BASE?.trim();
  if (!raw) return "";
  return raw.replace(/\/$/, "");
}