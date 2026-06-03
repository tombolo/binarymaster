import { CandleChart } from "./CandleChart";

export function TradeCard() {
  return (
    <div className="trade-card">
      <div className="corner-glow" />
      <div className="trade-card-header">
        <span className="asset-name">BTC / USD</span>
        <span className="asset-change">▲ +2.34%</span>
      </div>
      <div className="trade-card-header" style={{ marginBottom: "8px" }}>
        <span style={{ fontFamily: "var(--font-hd)", fontSize: "28px", fontWeight: 900, color: "#fff" }}>$67,841.00</span>
        <span style={{ fontSize: "12px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".1em" }}>60s Expiry</span>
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
