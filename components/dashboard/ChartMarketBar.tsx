"use client";

import { useRef, useEffect } from "react";

type Market = { symbol: string; displayName: string };

type ChartMarketBarProps = {
  markets: Market[];
  symbol: string;
  displayName: string;
  status: string;
  error: string | null;
  recentTicks: number[];
  marketOpen: boolean;
  onMarketOpenChange: (open: boolean) => void;
  onSelectMarket: (symbol: string) => void;
  formatPrice: (value: number) => string;
};

export function ChartMarketBar({
  markets,
  symbol,
  displayName,
  status,
  error,
  recentTicks,
  marketOpen,
  onMarketOpenChange,
  onSelectMarket,
  formatPrice,
}: ChartMarketBarProps) {
  const marketRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!marketOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (marketRef.current?.contains(event.target as Node)) return;
      onMarketOpenChange(false);
    };
    const timer = window.setTimeout(() => {
      document.addEventListener("mousedown", handleOutside);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [marketOpen, onMarketOpenChange]);

  const latestTick =
    status === "connected" && recentTicks.length > 0
      ? recentTicks[recentTicks.length - 1]
      : null;

  return (
    <div className="dash-chart-head">
      <div className="dash-volatility-box" ref={marketRef}>
        <button
          type="button"
          className="dash-asset-pill"
          onClick={() => onMarketOpenChange(!marketOpen)}
          aria-expanded={marketOpen}
          aria-haspopup="listbox"
        >
          {displayName}
          <span className="dash-chevron">▾</span>
        </button>
        {marketOpen && (
          <ul className="dash-market-menu" role="listbox" aria-label="Volatility markets">
            {markets.map((market) => (
              <li key={market.symbol} role="option" aria-selected={market.symbol === symbol}>
                <button
                  type="button"
                  className={`dash-market-option${market.symbol === symbol ? " is-active" : ""}`}
                  onClick={() => {
                    onSelectMarket(market.symbol);
                    onMarketOpenChange(false);
                  }}
                >
                  {market.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="dash-live-box" aria-live="polite">
        <span className="dash-live-box-badge">
          <span className="dash-live-dot" aria-hidden />
          Live
        </span>
        <div className="dash-live-ticks">
          {latestTick != null ? (
            <>
              <span className="dash-live-tick-item dash-live-tick-item--current">
                {formatPrice(latestTick)}
              </span>
              {recentTicks.slice(0, -1).map((tick, index) => (
                <span key={`hist-${tick}-${index}`} className="dash-live-tick-item dash-live-tick-item--hist">
                  {formatPrice(tick)}
                </span>
              ))}
            </>
          ) : (
            <span className="dash-live-tick-item dash-live-tick-item--status">
              {status === "connecting"
                ? "Connecting…"
                : status === "reconnecting"
                  ? "Reconnecting…"
                  : error || "Offline"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
