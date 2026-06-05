"use client";

import { useRef, useEffect } from "react";

type Market = { symbol: string; displayName: string };

type ChartMarketBarProps = {
  markets: Market[];
  symbol: string;
  displayName: string;
  status: string;
  error: string | null;
  price: number;
  priceChange: number;
  priceChangePct: number;
  marketOpen: boolean;
  onMarketOpenChange: (open: boolean) => void;
  onSelectMarket: (symbol: string) => void;
  formatPrice: (value: number) => string;
};

function MarketIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden>
      <rect x="3" y="11" width="3" height="6" rx="0.75" fill="currentColor" />
      <rect x="8.5" y="7" width="3" height="10" rx="0.75" fill="currentColor" />
      <rect x="14" y="4" width="3" height="13" rx="0.75" fill="currentColor" />
    </svg>
  );
}

function TrendIcon({ up }: { up: boolean }) {
  return (
    <svg
      className={`dash-market-selector-trend${up ? " dash-market-selector-trend--up" : " dash-market-selector-trend--down"}`}
      viewBox="0 0 16 10"
      fill="none"
      aria-hidden
    >
      {up ? (
        <path
          d="M1 8 L5 4 L8 6 L15 1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M1 2 L5 6 L8 4 L15 9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function formatChangeValue(value: number) {
  return Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatChangePct(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function ChartMarketBar({
  markets,
  symbol,
  displayName,
  status,
  error,
  price,
  priceChange,
  priceChangePct,
  marketOpen,
  onMarketOpenChange,
  onSelectMarket,
  formatPrice,
}: ChartMarketBarProps) {
  const marketRef = useRef<HTMLDivElement>(null);
  const isUp = priceChange >= 0;
  const connected = status === "connected" && price > 0;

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

  const statusLabel =
    status === "connecting"
      ? "Connecting…"
      : status === "reconnecting"
        ? "Reconnecting…"
        : error || "Offline";

  return (
    <div className="dash-chart-head">
      <div className="dash-volatility-box" ref={marketRef}>
        <button
          type="button"
          className={`dash-market-selector${marketOpen ? " is-open" : ""}`}
          onClick={() => onMarketOpenChange(!marketOpen)}
          aria-expanded={marketOpen}
          aria-haspopup="listbox"
          aria-label={`${displayName} market selector`}
        >
          <span className="dash-market-selector-icon">
            <MarketIcon />
          </span>

          <span className="dash-market-selector-body">
            <span className="dash-market-selector-name">{displayName}</span>
            <span className="dash-market-selector-live" aria-live="polite">
              {connected ? (
                <>
                  <span className="dash-market-selector-price">{formatPrice(price)}</span>
                  <span
                    className={`dash-market-selector-change dash-market-selector-change--${isUp ? "up" : "down"}`}
                  >
                    {formatChangeValue(priceChange)} ({formatChangePct(priceChangePct)})
                  </span>
                  <TrendIcon up={isUp} />
                </>
              ) : (
                <span className="dash-market-selector-status">{statusLabel}</span>
              )}
            </span>
          </span>

          <span className="dash-market-selector-chevron" aria-hidden>
            ▾
          </span>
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
    </div>
  );
}
