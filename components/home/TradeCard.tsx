import { CandleChart } from "./CandleChart";

export function TradeCard() {
  return (
    <div className="trade-card">
      <div className="corner-glow" />
      <div className="trade-card-header">
        <span className="asset-name">BTC / USD</span>
        <span className="asset-change">▲ +2.34%</span>
      </div>
      <div className="trade-card-header trade-card-price-row">
        <span className="trade-price">$67,841.00</span>
        <span className="trade-expiry">60s Expiry</span>
      </div>
      <div className="chart-wrap">
        <CandleChart />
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
        <span style={{ color: "var(--muted)", fontSize: "12px", textTransform: "uppercase", letterSpacing: ".1em" }}>Payout on win</span>
        <span className="payout-val">95%</span>
      </div>
    </div>
  );
}
