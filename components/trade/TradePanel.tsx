"use client";

import type { ContractQuoteState } from "@/hooks/useContractPayouts";
import { clampDigit, type TradeBarriers } from "@/lib/deriv/contracts";
import type { Position } from "@/lib/trade/portfolio";

type TradePanelProps = {
  tradeMode: "auto" | "manual";
  tradeType: "even-odd" | "match" | "over-under";
  amountMode: "stake" | "payout";
  stake: number;
  targetProfit: number;
  stopLoss: number;
  multiplier: number;
  placing: boolean;
  balance: number;
  tradeBarriers: TradeBarriers;
  contractDurationTicks: number;
  onContractDurationChange: (ticks: number) => void;
  onTradeModeChange: (mode: "auto" | "manual") => void;
  onTradeTypeChange: (type: "even-odd" | "match" | "over-under") => void;
  onMatchDigitChange: (digit: number) => void;
  onOverUnderBarrierChange: (barrier: number) => void;
  onAmountModeChange: (mode: "stake" | "payout") => void;
  onStakeChange: (stake: number) => void;
  onTargetProfitChange: (value: number) => void;
  onStopLossChange: (value: number) => void;
  onMultiplierChange: (value: number) => void;
};

const STAKE_PRESETS = [1, 5, 10, 25, 50, 100];
const DURATION_PRESETS = [1, 2, 3, 5, 10] as const;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const MIN_STAKE = 0.35;
const MAX_STAKE = 10_000;
const MIN_TICKS = 1;
const MAX_TICKS = 10;

function clampStake(value: number) {
  if (!Number.isFinite(value)) return MIN_STAKE;
  return Math.min(MAX_STAKE, Math.max(MIN_STAKE, Math.round(value * 100) / 100));
}

function clampTicks(value: number) {
  if (!Number.isFinite(value)) return MIN_TICKS;
  return Math.min(MAX_TICKS, Math.max(MIN_TICKS, Math.round(value)));
}

function parseNumberInput(raw: string, fallback: number) {
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const TRADE_TYPES: { id: TradePanelProps["tradeType"]; label: string }[] = [
  { id: "even-odd", label: "Even / Odd" },
  { id: "match", label: "Match / Differ" },
  { id: "over-under", label: "Over / Under" },
];

function RiskInput({
  label,
  value,
  onChange,
  variant,
  step = 0.01,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  variant?: "loss" | "profit";
  step?: number;
}) {
  return (
    <label className={`dash-risk-input${variant ? ` dash-risk-input--${variant}` : ""}`}>
      <span>{label}</span>
      <div className="dash-risk-input-wrap">
        <span className="dash-risk-input-prefix">$</span>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step={step}
          value={value || ""}
          onChange={(e) => onChange(Math.max(0, parseNumberInput(e.target.value, 0)))}
        />
      </div>
    </label>
  );
}

function DigitBarrierPicker({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (digit: number) => void;
}) {
  return (
    <div className="dash-digit-barrier-field">
      <div className="dash-digit-barrier-head">
        <label>{label}</label>
        <span className="dash-digit-barrier-hint">{hint}</span>
      </div>
      <div className="dash-digit-barrier-control">
        <label className="dash-digit-barrier-input-label">
          <span className="sr-only">{label} value</span>
          <input
            type="number"
            className="dash-digit-barrier-input"
            inputMode="numeric"
            min={0}
            max={9}
            step={1}
            value={value}
            onChange={(e) => onChange(clampDigit(parseNumberInput(e.target.value, value)))}
            aria-label={`${label} (0–9)`}
          />
        </label>
        <div className="dash-digit-barrier-grid" role="group" aria-label={label}>
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              className={value === digit ? "is-active" : ""}
              aria-pressed={value === digit}
              onClick={() => onChange(digit)}
            >
              {digit}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TradePanel({
  tradeMode,
  tradeType,
  amountMode,
  stake,
  targetProfit,
  stopLoss,
  multiplier,
  placing,
  balance,
  tradeBarriers,
  contractDurationTicks,
  onContractDurationChange,
  onTradeModeChange,
  onTradeTypeChange,
  onMatchDigitChange,
  onOverUnderBarrierChange,
  onAmountModeChange,
  onStakeChange,
  onTargetProfitChange,
  onStopLossChange,
  onMultiplierChange,
}: TradePanelProps) {
  return (
    <>
      <div className="dash-mode-toggle">
        <button
          type="button"
          className={tradeMode === "auto" ? "is-active" : ""}
          onClick={() => onTradeModeChange("auto")}
        >
          AUTO
        </button>
        <button
          type="button"
          className={tradeMode === "manual" ? "is-active" : ""}
          onClick={() => onTradeModeChange("manual")}
        >
          MANUAL
        </button>
      </div>

      <div className="dash-trade-type-field">
        <label htmlFor="dash-trade-type">Trade type</label>
        <select
          id="dash-trade-type"
          className="dash-trade-type-select"
          value={tradeType}
          onChange={(e) => {
            onTradeTypeChange(e.target.value as TradePanelProps["tradeType"]);
            e.currentTarget.blur();
          }}
        >
          {TRADE_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      {tradeType === "match" && (
        <DigitBarrierPicker
          label="Prediction digit"
          hint="Match / Differ use this digit"
          value={clampDigit(tradeBarriers.matchDigit)}
          onChange={onMatchDigitChange}
        />
      )}

      {tradeType === "over-under" && (
        <DigitBarrierPicker
          label="Barrier"
          hint="Over = above · Under = below"
          value={clampDigit(tradeBarriers.overUnderBarrier)}
          onChange={onOverUnderBarrierChange}
        />
      )}

      <div className="dash-duration-field">
        <label htmlFor="dash-contract-duration-input">Duration (ticks)</label>
        <div className="dash-duration-control">
          <div className="dash-duration-input-wrap">
            <input
              id="dash-contract-duration-input"
              type="number"
              className="dash-duration-input"
              inputMode="numeric"
              min={MIN_TICKS}
              max={MAX_TICKS}
              step={1}
              value={contractDurationTicks}
              onChange={(e) =>
                onContractDurationChange(clampTicks(parseNumberInput(e.target.value, MIN_TICKS)))
              }
              aria-describedby="dash-contract-duration-hint"
            />
            <span className="dash-duration-suffix" id="dash-contract-duration-hint">
              ticks
            </span>
          </div>
          <div className="dash-duration-presets" role="group" aria-label="Duration presets">
            {DURATION_PRESETS.map((ticks) => (
              <button
                key={ticks}
                type="button"
                className={contractDurationTicks === ticks ? "is-active" : ""}
                aria-pressed={contractDurationTicks === ticks}
                onClick={() => onContractDurationChange(ticks)}
              >
                {ticks}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="dash-stake-section">
        <div className="dash-stake-toggle">
          <button
            type="button"
            className={amountMode === "stake" ? "is-active" : ""}
            onClick={() => onAmountModeChange("stake")}
          >
            Stake
          </button>
          <button
            type="button"
            className={amountMode === "payout" ? "is-active" : ""}
            onClick={() => onAmountModeChange("payout")}
          >
            Payout
          </button>
        </div>

        <div className="dash-stake-input">
          <button
            type="button"
            aria-label="Decrease stake"
            onClick={() => onStakeChange(clampStake(stake - 1))}
          >
            −
          </button>
          <label className="dash-stake-val-wrap">
            <span className="sr-only">Stake amount (USD)</span>
            <input
              type="number"
              className="dash-stake-val-input"
              inputMode="decimal"
              min={MIN_STAKE}
              max={MAX_STAKE}
              step="0.01"
              value={stake}
              onChange={(e) => onStakeChange(clampStake(parseNumberInput(e.target.value, stake)))}
            />
            <span className="dash-stake-currency" aria-hidden>
              USD
            </span>
          </label>
          <button
            type="button"
            aria-label="Increase stake"
            onClick={() => onStakeChange(clampStake(stake + 1))}
          >
            +
          </button>
        </div>

        <div className="dash-stake-presets">
          {STAKE_PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              className={stake === v ? "is-active" : ""}
              onClick={() => onStakeChange(v)}
            >
              ${v}
            </button>
          ))}
        </div>
      </div>

      <div className="dash-risk-row dash-risk-row--inputs">
        <RiskInput
          label="Target Profit"
          value={targetProfit}
          onChange={onTargetProfitChange}
          variant="profit"
        />
        <RiskInput
          label="Stop Loss"
          value={stopLoss}
          onChange={onStopLossChange}
          variant="loss"
        />
        <label className="dash-risk-input">
          <span>Multiplier</span>
          <div className="dash-risk-input-wrap">
            <span className="dash-risk-input-prefix">x</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="10"
              step="1"
              value={multiplier}
              onChange={(e) =>
                onMultiplierChange(
                  Math.min(10, Math.max(1, Math.round(parseNumberInput(e.target.value, multiplier)))),
                )
              }
            />
          </div>
        </label>
      </div>
    </>
  );
}

const TRADE_ACTION_LABELS: Record<
  TradePanelProps["tradeType"],
  { primary: string; secondary: string; primaryIcon: string; secondaryIcon: string }
> = {
  "even-odd": { primary: "Even", secondary: "Odd", primaryIcon: "▦", secondaryIcon: "△" },
  match: { primary: "Match", secondary: "Differ", primaryIcon: "◎", secondaryIcon: "≠" },
  "over-under": { primary: "Over", secondary: "Under", primaryIcon: "↑", secondaryIcon: "↓" },
};

const TRADE_DIRECTIONS: Record<
  TradePanelProps["tradeType"],
  { primary: Position["direction"]; secondary: Position["direction"] }
> = {
  "even-odd": { primary: "even", secondary: "odd" },
  match: { primary: "match", secondary: "differ" },
  "over-under": { primary: "over", secondary: "under" },
};

function formatPayoutLabel(quote: ContractQuoteState) {
  if (quote.loading) {
    return { amount: "Loading…", pct: "Deriv proposal" };
  }
  if (quote.error) {
    return { amount: "Unavailable", pct: quote.error };
  }
  return {
    amount: `${quote.payoutTotal.toFixed(2)} USD`,
    pct: `+$${quote.profitAmount.toFixed(2)} profit`,
  };
}

export function TradePanelActions({
  tradeType,
  primaryQuote,
  secondaryQuote,
  placing,
  tradeMode,
  autoTradeDirection,
  canTradePrimary,
  canTradeSecondary,
  onBuyPrimary,
  onBuySecondary,
}: {
  tradeType: TradePanelProps["tradeType"];
  primaryQuote: ContractQuoteState;
  secondaryQuote: ContractQuoteState;
  placing: boolean;
  tradeMode: TradePanelProps["tradeMode"];
  autoTradeDirection: Position["direction"] | null;
  canTradePrimary: boolean;
  canTradeSecondary: boolean;
  onBuyPrimary: () => void;
  onBuySecondary: () => void;
}) {
  const labels = TRADE_ACTION_LABELS[tradeType];
  const dirs = TRADE_DIRECTIONS[tradeType];
  const primary = formatPayoutLabel(primaryQuote);
  const secondary = formatPayoutLabel(secondaryQuote);
  const autoTrading = tradeMode === "auto" && autoTradeDirection !== null;
  const primaryAuto = autoTrading && autoTradeDirection === dirs.primary;
  const secondaryAuto = autoTrading && autoTradeDirection === dirs.secondary;

  const primaryDisabled = primaryAuto ? false : autoTrading ? true : !canTradePrimary;
  const secondaryDisabled = secondaryAuto ? false : autoTrading ? true : !canTradeSecondary;

  return (
    <div className="dash-trade-actions">
      <button
        type="button"
        className={`dash-trade-btn dash-trade-btn--even${primaryAuto ? " is-auto-active" : ""}`}
        disabled={primaryDisabled}
        aria-label={primaryAuto ? `Stop auto ${labels.primary} trading` : `Purchase ${labels.primary}`}
        onClick={onBuyPrimary}
      >
        <span className="dash-trade-btn-glow" aria-hidden />
        <span className="dash-trade-btn-content">
          <span className="dash-trade-btn-top">
            <span className="dash-trade-btn-icon" aria-hidden>
              {primaryAuto ? "■" : labels.primaryIcon}
            </span>
            <span className="dash-trade-btn-label">{primaryAuto ? "Stop" : labels.primary}</span>
          </span>
          {primaryAuto ? (
            <span className="dash-trade-btn-pct">Tap to stop auto trading</span>
          ) : (
            <>
              <span className="dash-trade-btn-amt">{primary.amount}</span>
              <span className="dash-trade-btn-pct">{primary.pct}</span>
            </>
          )}
        </span>
        {placing && !primaryAuto && <span className="dash-trade-btn-loading" aria-hidden />}
      </button>

      <button
        type="button"
        className={`dash-trade-btn dash-trade-btn--odd${secondaryAuto ? " is-auto-active" : ""}`}
        disabled={secondaryDisabled}
        aria-label={
          secondaryAuto ? `Stop auto ${labels.secondary} trading` : `Purchase ${labels.secondary}`
        }
        onClick={onBuySecondary}
      >
        <span className="dash-trade-btn-glow" aria-hidden />
        <span className="dash-trade-btn-content">
          <span className="dash-trade-btn-top">
            <span className="dash-trade-btn-icon" aria-hidden>
              {secondaryAuto ? "■" : labels.secondaryIcon}
            </span>
            <span className="dash-trade-btn-label">{secondaryAuto ? "Stop" : labels.secondary}</span>
          </span>
          {secondaryAuto ? (
            <span className="dash-trade-btn-pct">Tap to stop auto trading</span>
          ) : (
            <>
              <span className="dash-trade-btn-amt">{secondary.amount}</span>
              <span className="dash-trade-btn-pct">{secondary.pct}</span>
            </>
          )}
        </span>
        {placing && !secondaryAuto && <span className="dash-trade-btn-loading" aria-hidden />}
      </button>
    </div>
  );
}
