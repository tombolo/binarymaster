import type { DerivActiveSymbol, DerivMarket } from "./types";

export function isVolatilitySymbol(symbol: string, displayName: string): boolean {
  const name = displayName.toLowerCase();
  if (name.includes("volatility")) return true;
  if (/^1HZ\d+V$/.test(symbol)) return true;
  if (/^R_\d+$/.test(symbol) && name.includes("index")) return true;
  return false;
}

export function parseVolatilityMarkets(symbols: DerivActiveSymbol[]): DerivMarket[] {
  const seen = new Set<string>();

  return symbols
    .filter(({ symbol, display_name }) => {
      if (seen.has(symbol)) return false;
      if (!isVolatilitySymbol(symbol, display_name)) return false;
      seen.add(symbol);
      return true;
    })
    .map(({ symbol, display_name }) => ({
      symbol,
      displayName: display_name,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}
