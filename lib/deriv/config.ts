export const DERIV_APP_ID = process.env.NEXT_PUBLIC_DERIV_APP_ID ?? "70344";

export const DERIV_WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${DERIV_APP_ID}`;

export const TICK_ANALYSIS_COUNT = 1000;

export const DEFAULT_SYMBOL = "1HZ10V";
