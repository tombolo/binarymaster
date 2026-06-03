import { TICKERS } from "./data";

export function Ticker() {
  return (
    <div className="ticker-wrap">
      <div className="ticker-track">
        {[...TICKERS, ...TICKERS].map((t, i) => (
          <div className="ticker-item" key={i}>
            <span className="ticker-pair">{t.pair}</span>
            <span className="ticker-price">{t.price}</span>
            <span className={t.up ? "ticker-up" : "ticker-dn"}>{t.change}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
