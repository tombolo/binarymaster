"use client";

import type { TradeSignal } from "@/lib/trade/ai-signals";

type AiSignalsPanelProps = {
  open: boolean;
  onClose: () => void;
  theme: "dark" | "light";
  currentSymbol: string;
  signals: TradeSignal[];
  scanning: boolean;
  progress: { done: number; total: number };
  error: string | null;
  scannedAt: number | null;
  canExecute: boolean;
  stake: number;
  onRescan: () => void;
  onExecute: (signal: TradeSignal) => void;
  executingId: string | null;
};

function confidenceTone(confidence: number): "high" | "mid" | "low" {
  if (confidence >= 75) return "high";
  if (confidence >= 65) return "mid";
  return "low";
}

function formatScannedAt(timestamp: number | null) {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AiSignalsPanel({
  open,
  onClose,
  theme,
  currentSymbol,
  signals,
  scanning,
  progress,
  error,
  scannedAt,
  canExecute,
  stake,
  onRescan,
  onExecute,
  executingId,
}: AiSignalsPanelProps) {
  if (!open) return null;

  const scannedLabel = formatScannedAt(scannedAt);

  return (
    <aside
      className={`dash-ai-signals dash-ai-signals--${theme}`}
      aria-label="AI market signals"
    >
      <div className="dash-ai-signals-glow" aria-hidden />

      <header className="dash-ai-signals-head">
        <div className="dash-ai-signals-head-info">
          <span className="dash-ai-signals-avatar" aria-hidden>
            ✦
          </span>
          <div>
            <strong>AI Signals</strong>
            <span className="dash-ai-signals-status">
              <span className="dash-ai-signals-status-dot" />
              {scanning
                ? `Scanning ${progress.done}/${progress.total} markets…`
                : scannedLabel
                  ? `Updated ${scannedLabel}`
                  : "Ready to scan"}
            </span>
          </div>
        </div>
        <div className="dash-ai-signals-head-actions">
          <button
            type="button"
            className="dash-ai-signals-rescan"
            onClick={onRescan}
            disabled={scanning}
          >
            {scanning ? "Scanning…" : "Rescan"}
          </button>
          <button
            type="button"
            className="dash-ai-signals-close"
            aria-label="Close AI signals"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>

      <div className="dash-ai-signals-intro">
        <p>
          AI scans volatility markets on live tick data and ranks the strongest Even/Odd, Match,
          and Over/Under setups. Execute in one tap at your current ${stake.toFixed(2)} stake.
        </p>
      </div>

      {error && <div className="dash-ai-signals-error">{error}</div>}

      <div className="dash-ai-signals-list">
        {scanning && signals.length === 0 ? (
          <div className="dash-ai-signals-loading" role="status">
            <span className="dash-ai-signals-spinner" aria-hidden />
            <span>Analyzing digit patterns across markets…</span>
          </div>
        ) : signals.length === 0 ? (
          <div className="dash-ai-signals-empty">
            No strong signals right now. Tap <strong>Rescan</strong> to refresh.
          </div>
        ) : (
          signals.map((signal, index) => {
            const tone = confidenceTone(signal.confidence);
            const isCurrentMarket = signal.symbol === currentSymbol;
            const isExecuting = executingId === signal.id;

            return (
              <article
                key={signal.id}
                className={`dash-ai-signal-card dash-ai-signal-card--${tone}${isCurrentMarket ? " is-current-market" : ""}`}
              >
                <div className="dash-ai-signal-card-top">
                  <span className="dash-ai-signal-rank">#{index + 1}</span>
                  <div className="dash-ai-signal-market">
                    <strong>{signal.displayName}</strong>
                    {isCurrentMarket && <span className="dash-ai-signal-badge">Active chart</span>}
                  </div>
                  <span className={`dash-ai-signal-confidence dash-ai-signal-confidence--${tone}`}>
                    {signal.confidence}%
                  </span>
                </div>

                <div className="dash-ai-signal-pick">
                  <span className="dash-ai-signal-label">{signal.label}</span>
                  <span className="dash-ai-signal-type">{signal.tradeType.replace("-", " ")}</span>
                </div>

                <p className="dash-ai-signal-reason">{signal.reason}</p>

                <button
                  type="button"
                  className="dash-ai-signal-execute"
                  disabled={!canExecute || scanning || isExecuting}
                  onClick={() => onExecute(signal)}
                >
                  {isExecuting
                    ? "Placing…"
                    : isCurrentMarket
                      ? `Execute ${signal.label}`
                      : `Switch & execute ${signal.label}`}
                </button>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}
