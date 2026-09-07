"use client";

import { useEffect, useId, useState } from "react";

import type { AiSignalTradeType, TradeSignal } from "@/lib/trade/ai-signals";

type AiSignalsPanelProps = {
  open: boolean;
  onClose: () => void;
  theme: "dark" | "light";
  currentSymbol: string;
  bestSignal: TradeSignal | null;
  signals: TradeSignal[];
  scanning: boolean;
  progress: { done: number; total: number };
  error: string | null;
  scannedAt: number | null;
  canExecute: boolean;
  stake: number;
  onStakeChange: (stake: number) => void;
  onDeepScan: (tradeType: AiSignalTradeType) => void;
  onLoadBot: (signal: TradeSignal) => void;
  onExecuteOnce: (signal: TradeSignal) => void;
  executingId: string | null;
  loadingBot: boolean;
};

const MARKET_OPTIONS: { value: AiSignalTradeType; label: string }[] = [
  { value: "even-odd", label: "Even / Odd" },
  { value: "match", label: "Match / Differ" },
  { value: "over-under", label: "Over / Under" },
];

const STAKE_PRESETS = [1, 5, 10, 25, 50, 100];

function confidenceTone(confidence: number): "high" | "mid" | "low" {
  if (confidence >= 75) return "high";
  if (confidence >= 65) return "mid";
  return "low";
}

export function AiSignalsPanel({
  open,
  onClose,
  theme,
  currentSymbol,
  bestSignal,
  signals,
  scanning,
  progress,
  error,
  scannedAt,
  canExecute,
  stake,
  onStakeChange,
  onDeepScan,
  onLoadBot,
  onExecuteOnce,
  executingId,
  loadingBot,
}: AiSignalsPanelProps) {
  const titleId = useId();
  const [tradeType, setTradeType] = useState<AiSignalTradeType>("even-odd");
  const [stakeDraft, setStakeDraft] = useState(String(stake));
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setStakeDraft(String(stake));
      setMenuOpen(false);
    }
  }, [open, stake]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const progressPct =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const scanComplete = Boolean(scannedAt) && !scanning;
  const selectedLabel =
    MARKET_OPTIONS.find((option) => option.value === tradeType)?.label ?? "Even / Odd";

  function commitStake(raw: string) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setStakeDraft(String(stake));
      return;
    }
    const next = Math.round(parsed * 100) / 100;
    setStakeDraft(String(next));
    onStakeChange(next);
  }

  function handleDeepScan() {
    commitStake(stakeDraft);
    const parsed = Number(stakeDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onDeepScan(tradeType);
  }

  return (
    <div className={`dash-entry-scanner-root dash-entry-scanner-root--${theme}`} role="presentation">
      <button
        type="button"
        className="dash-entry-scanner-backdrop"
        aria-label="Close entry scanner"
        onClick={onClose}
      />

      <div
        className="dash-entry-scanner"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="dash-entry-scanner-glow" aria-hidden />

        <header className="dash-entry-scanner-head">
          <div className="dash-entry-scanner-head-info">
            <span className="dash-entry-scanner-avatar" aria-hidden>
              ✦
            </span>
            <div>
              <strong id={titleId}>Entry Scanner</strong>
              <span className="dash-entry-scanner-sub">AI deep scan · volatility indices</span>
            </div>
          </div>
          <button
            type="button"
            className="dash-entry-scanner-close"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <p className="dash-entry-scanner-intro">
          Set your <strong>stake</strong>, pick a market category, then deep-scan every volatility /
          synthetic index. The scanner surfaces the best entry from live tick patterns.
        </p>

        <label className="dash-entry-scanner-field">
          <span>Stake (USD)</span>
          <div className="dash-entry-scanner-stake">
            <button
              type="button"
              aria-label="Decrease stake"
              disabled={scanning}
              onClick={() => {
                const next = Math.max(0.35, Math.round((Number(stakeDraft) || stake) * 100) / 100 - 1);
                setStakeDraft(String(next));
                onStakeChange(next);
              }}
            >
              −
            </button>
            <div className="dash-entry-scanner-stake-val">
              <span>$</span>
              <input
                type="number"
                min={0.35}
                step={0.01}
                inputMode="decimal"
                placeholder="10"
                value={stakeDraft}
                disabled={scanning}
                onChange={(event) => setStakeDraft(event.target.value)}
                onBlur={() => commitStake(stakeDraft)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitStake(stakeDraft);
                  }
                }}
              />
            </div>
            <button
              type="button"
              aria-label="Increase stake"
              disabled={scanning}
              onClick={() => {
                const next = Math.round(((Number(stakeDraft) || stake) + 1) * 100) / 100;
                setStakeDraft(String(next));
                onStakeChange(next);
              }}
            >
              +
            </button>
          </div>
          <div className="dash-entry-scanner-presets">
            {STAKE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={Number(stakeDraft) === preset ? "is-active" : undefined}
                disabled={scanning}
                onClick={() => {
                  setStakeDraft(String(preset));
                  onStakeChange(preset);
                }}
              >
                ${preset}
              </button>
            ))}
          </div>
        </label>

        <div className="dash-entry-scanner-field">
          <span>Market</span>
          <div className={`dash-entry-scanner-select${menuOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="dash-entry-scanner-select-trigger"
              disabled={scanning}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((openMenu) => !openMenu)}
            >
              {selectedLabel}
              <span aria-hidden>▾</span>
            </button>
            {menuOpen ? (
              <ul className="dash-entry-scanner-select-menu" role="listbox">
                {MARKET_OPTIONS.map((option) => (
                  <li key={option.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={tradeType === option.value}
                      className={tradeType === option.value ? "is-selected" : undefined}
                      onClick={() => {
                        setTradeType(option.value);
                        setMenuOpen(false);
                      }}
                    >
                      {option.label}
                      {tradeType === option.value ? <span aria-hidden>✓</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="dash-entry-scanner-progress" aria-live="polite">
          <div className="dash-entry-scanner-progress-meta">
            <span>
              {scanning
                ? "Scanning markets…"
                : scanComplete
                  ? "Scan complete"
                  : "Ready to scan"}
            </span>
            <span>
              {progress.total > 0 ? `${progress.done}/${progress.total}` : "0/0"}
            </span>
          </div>
          <div className="dash-entry-scanner-progress-track">
            <div
              className="dash-entry-scanner-progress-fill"
              style={{ width: `${scanning || scanComplete ? progressPct : 0}%` }}
            />
          </div>
        </div>

        {error ? <div className="dash-entry-scanner-error">{error}</div> : null}

        {bestSignal ? (
          <article
            className={`dash-entry-best dash-entry-best--${confidenceTone(bestSignal.confidence)}`}
          >
            <div className="dash-entry-best-top">
              <div>
                <span className="dash-entry-best-eyebrow">Best entry found</span>
                <strong>{bestSignal.displayName}</strong>
                <p>
                  Suggested side: <em>{bestSignal.label}</em>
                  {bestSignal.symbol === currentSymbol ? " · Active chart" : ""}
                </p>
              </div>
              <span className="dash-entry-best-score">{bestSignal.confidence}%</span>
            </div>
            <p className="dash-entry-best-reason">{bestSignal.reason}</p>
          </article>
        ) : null}

        {scanComplete && signals.length > 1 ? (
          <div className="dash-entry-alts">
            <span className="dash-entry-alts-label">Other strong setups</span>
            {signals.slice(1, 4).map((signal) => (
              <button
                key={signal.id}
                type="button"
                className="dash-entry-alt"
                disabled={!canExecute || scanning || executingId === signal.id}
                onClick={() => onExecuteOnce(signal)}
              >
                <span>
                  <strong>{signal.displayName}</strong>
                  <em>{signal.label}</em>
                </span>
                <span>{signal.confidence}%</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="dash-entry-scanner-actions">
          <button
            type="button"
            className="dash-entry-scanner-primary"
            disabled={scanning || Number(stakeDraft) <= 0}
            onClick={handleDeepScan}
          >
            {scanning ? (
              <>
                <span className="dash-entry-scanner-spinner" aria-hidden />
                Scanning…
              </>
            ) : (
              <>
                <span aria-hidden>⌕</span>
                Deep Scan for Best Market
              </>
            )}
          </button>

          <button
            type="button"
            className="dash-entry-scanner-secondary"
            disabled={!bestSignal || scanning || !canExecute || loadingBot}
            onClick={() => bestSignal && onLoadBot(bestSignal)}
          >
            {loadingBot ? "Loading bot…" : "Load Deep Scanner Bot"}
          </button>
        </div>
      </div>
    </div>
  );
}
