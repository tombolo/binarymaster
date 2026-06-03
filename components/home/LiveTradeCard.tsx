"use client";

import { useEffect, useState } from "react";
import { CandleChart } from "./CandleChart";

const TICK_PAIRS = ["BTC/USD", "EUR/USD", "GOLD", "ETH/USD"];

function formatPrice(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function LiveTradeCard() {
  const [price, setPrice] = useState(67841);
  const [change, setChange] = useState(2.34);
  const [tick, setTick] = useState(false);
  const [up, setUp] = useState(true);

  useEffect(() => {
    let flashTimer: ReturnType<typeof setTimeout>;

    const interval = setInterval(() => {
      const delta = (Math.random() > 0.45 ? 1 : -1) * Math.floor(Math.random() * 85 + 5);
      setPrice((p) => {
        const next = Math.max(67000, Math.min(69200, p + delta));
        setUp(next >= p);
        setChange(parseFloat((Math.abs(((next - p) / p) * 100 * 80)).toFixed(2)) || 0.01);
        return next;
      });
      setTick(true);
      flashTimer = setTimeout(() => setTick(false), 450);
    }, 1400);

    return () => {
      clearInterval(interval);
      clearTimeout(flashTimer);
    };
  }, []);

  return (
    <div className={`trade-card trade-card--live ${tick ? "trade-card--tick" : ""}`}>
      <div className="trade-live-badge">
        <span className="live-dot" />
        LIVE
      </div>
      <div className="corner-glow" />
      <div className="trade-card-header">
        <span className="asset-name">BTC / USD</span>
        <span className={`asset-change ${up ? "asset-change--up" : "asset-change--dn"}`}>
          {up ? "▲" : "▼"} {change.toFixed(2)}%
        </span>
      </div>
      <div className="trade-card-header trade-card-price-row">
        <span className={`trade-price ${tick ? "trade-price--flash" : ""}`}>${formatPrice(price)}</span>
        <span className="trade-expiry">
          <span className="expiry-pulse" />
          60s Expiry
        </span>
      </div>
      <div className="chart-wrap chart-wrap--live">
        <CandleChart />
        <span className="chart-live-label">Updating</span>
      </div>
      <div className="trade-btns">
        <button type="button" className="btn-call">
          ▲ CALL
        </button>
        <button type="button" className="btn-put">
          ▼ PUT
        </button>
      </div>
      <div className="payout-row">
        <span className="payout-label">Payout on win</span>
        <span className="payout-val">95%</span>
      </div>
      <div className="trade-stream-footer" aria-hidden>
        {TICK_PAIRS.map((p) => (
          <span key={p}>{p}</span>
        ))}
      </div>
    </div>
  );
}
