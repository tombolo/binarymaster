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

  useEffect(() => {
    if (!marketOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!marketRef.current?.contains(event.target as Node)) onMarketOpenChange(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [marketOpen, onMarketOpenChange]);

  const changeSign = priceChange >= 0 ? "+" : "-";
  const changeClass = priceChange >= 0 ? "dash-price-change--up" : "dash-price-change--down";
  const tickerLabel =
    status === "connected"
      ? `${displayName} ${formatPrice(price)} ${changeSign}${Math.abs(priceChangePct).toFixed(2)}%`
      : status === "connecting"
        ? "Connecting…"
        : error || "Offline";

  return (
    <div className="dash-chart-head">
      <div className="dash-chart-head-row">
        <div className="dash-market-picker" ref={marketRef}>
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

        <div className="dash-live-stream" aria-live="polite">
          <span className="dash-live-stream-badge">
            <span className="dash-live-dot" />
            Live
          </span>
          <div className="dash-live-stream-track" aria-hidden>
            <span className="dash-live-stream-tick">{tickerLabel}</span>
            <span className="dash-live-stream-tick">{tickerLabel}</span>
          </div>
        </div>
      </div>

      <div className="dash-price-block dash-price-block--head">
        <span className="dash-price">
          {status === "connected" ? formatPrice(price) : status === "connecting" ? "…" : "—"}
        </span>
        <span className={`dash-price-change ${changeClass}`}>
          {status === "connected" ? (
            <>
              {changeSign}
              {formatPrice(Math.abs(priceChange))} ({changeSign}
              {Math.abs(priceChangePct).toFixed(2)}%)
            </>
          ) : error ? (
            error
          ) : (
            "Connecting…"
          )}
        </span>
      </div>
    </div>
  );
}
