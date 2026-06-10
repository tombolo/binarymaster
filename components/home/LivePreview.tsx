"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ASSET_TICKER, LIVE_TRADES } from "./data";

function formatPrice(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function PriceChart() {
  return (
    <svg className="preview-chart" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,90 C40,85 60,70 100,72 C140,74 160,55 200,58 C240,61 280,40 320,35 C360,30 380,25 400,20 L400,120 L0,120 Z"
        fill="url(#chartFill)"
      />
      <path
        d="M0,90 C40,85 60,70 100,72 C140,74 160,55 200,58 C240,61 280,40 320,35 C360,30 380,25 400,20"
        fill="none"
        stroke="#22c55e"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="400" cy="20" r="4" fill="#22c55e" />
    </svg>
  );
}

export function LivePreview() {
  const [price, setPrice] = useState(43406.66);
  const [change, setChange] = useState(0.35);
  const tickerItems = [...ASSET_TICKER, ...ASSET_TICKER];

  useEffect(() => {
    const interval = setInterval(() => {
      setPrice((p) => {
        const delta = (Math.random() > 0.45 ? 1 : -1) * (Math.random() * 40 + 5);
        const next = Math.max(42800, Math.min(44200, p + delta));
        setChange(parseFloat((((next - p) / p) * 100).toFixed(2)));
        return next;
      });
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="live-preview" id="markets">
      <div className="live-preview-inner">
        <div className="asset-ticker" aria-hidden>
          <div className="asset-ticker-track">
            {tickerItems.map((asset, i) => (
              <div className="asset-ticker-item" key={`${asset.symbol}-${i}`}>
                <span className="asset-icon" style={{ background: asset.color }}>
                  {asset.symbol[0]}
                </span>
                <span className="asset-name">{asset.name}</span>
                <span className="asset-price">{asset.price}</span>
                <span className={asset.up ? "asset-up" : "asset-down"}>{asset.change}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="preview-card">
          <div className="preview-card-head">
            <div className="preview-asset">
              <span className="preview-asset-icon">B</span>
              <div>
                <div className="preview-asset-row">
                  <strong>BTC/USD</strong>
                  <span className="live-badge">
                    <span className="live-dot" /> LIVE
                  </span>
                </div>
                <span className="preview-asset-sub">Bitcoin / US Dollar</span>
              </div>
            </div>
            <div className="preview-price-block">
              <span className="preview-price">${formatPrice(price)}</span>
              <span className={change >= 0 ? "preview-change-up" : "preview-change-down"}>
                {change >= 0 ? "+" : ""}
                {change.toFixed(2)}%
              </span>
            </div>
          </div>

          <PriceChart />

          <div className="live-trades">
            <h3 className="live-trades-label">LIVE TRADES</h3>
            <ul className="live-trades-list">
              {LIVE_TRADES.map((trade) => (
                <li key={`${trade.name}-${trade.amount}`} className="live-trade-row">
                  <span
                    className={`live-trade-arrow ${trade.direction === "Higher" ? "up" : "down"}`}
                    aria-hidden
                  >
                    {trade.direction === "Higher" ? "↑" : "↓"}
                  </span>
                  <div className="live-trade-info">
                    <strong>{trade.name}</strong>
                    <span>{trade.ago}</span>
                  </div>
                  <div className="live-trade-amount">
                    <strong className={trade.direction === "Higher" ? "up" : "down"}>
                      ${trade.amount}
                    </strong>
                    <span>{trade.direction}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Link href="/signup" className="btn-start-trading">
          Start Trading
        </Link>
      </div>
    </section>
  );
}
