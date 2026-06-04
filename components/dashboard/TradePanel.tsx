"use client";

import type { ContractQuoteState } from "@/hooks/useContractPayouts";
import { clampDigit, type TradeBarriers } from "@/lib/deriv/contracts";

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
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  variant?: "loss" | "profit";
}) {
  return (
    <label className={`dash-risk-input${variant ? ` dash-risk-input--${variant}` : ""}`}>
      <span>{label}</span>
      <div className="dash-risk-input-wrap">
        <span className="dash-risk-input-prefix">$</span>
        <input
          type="number"
          min="0"
          step="1"
          value={value || ""}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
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
        <label htmlFor="dash-contract-duration">Duration (ticks)</label>
        <div className="dash-duration-presets" id="dash-contract-duration" role="group">
          {DURATION_PRESETS.map((ticks) => (
            <button
              key={ticks}
              type="button"
              className={contractDurationTicks === ticks ? "is-active" : ""}
              aria-pressed={contractDurationTicks === ticks}
              onClick={() => onContractDurationChange(ticks)}
            >
              {ticks} tick{ticks === 1 ? "" : "s"}
            </button>
          ))}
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
          <button type="button" onClick={() => onStakeChange(Math.max(1, stake - 1))}>
            −
          </button>
          <span className="dash-stake-val">
            {stake}
            <span className="dash-stake-currency">$</span>
          </span>
          <button type="button" onClick={() => onStakeChange(stake + 1)}>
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
              min="1"
              max="10"
              step="1"
              value={multiplier}
              onChange={(e) => onMultiplierChange(Math.max(1, Number(e.target.value) || 1))}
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
  canTradePrimary,
  canTradeSecondary,
  onBuyPrimary,
  onBuySecondary,
}: {
  tradeType: TradePanelProps["tradeType"];
  primaryQuote: ContractQuoteState;
  secondaryQuote: ContractQuoteState;
  placing: boolean;
  canTradePrimary: boolean;
  canTradeSecondary: boolean;
  onBuyPrimary: () => void;
  onBuySecondary: () => void;
}) {
  const labels = TRADE_ACTION_LABELS[tradeType];
  const primary = formatPayoutLabel(primaryQuote);
  const secondary = formatPayoutLabel(secondaryQuote);

  return (
    <div className="dash-trade-actions">
      <button
        type="button"
        className="dash-trade-btn dash-trade-btn--even"
        disabled={!canTradePrimary}
        onClick={onBuyPrimary}
      >
        <span className="dash-trade-btn-glow" aria-hidden />
        <span className="dash-trade-btn-content">
          <span className="dash-trade-btn-top">
            <span className="dash-trade-btn-icon">{labels.primaryIcon}</span>
            <span className="dash-trade-btn-label">{labels.primary}</span>
          </span>
          <span className="dash-trade-btn-amt">{primary.amount}</span>
          <span className="dash-trade-btn-pct">{primary.pct}</span>
        </span>
        {placing && <span className="dash-trade-btn-loading" aria-hidden />}
      </button>

      <button
        type="button"
        className="dash-trade-btn dash-trade-btn--odd"
        disabled={!canTradeSecondary}
        onClick={onBuySecondary}
      >
        <span className="dash-trade-btn-glow" aria-hidden />
        <span className="dash-trade-btn-content">
          <span className="dash-trade-btn-top">
            <span className="dash-trade-btn-icon">{labels.secondaryIcon}</span>
            <span className="dash-trade-btn-label">{labels.secondary}</span>
          </span>
          <span className="dash-trade-btn-amt">{secondary.amount}</span>
          <span className="dash-trade-btn-pct">{secondary.pct}</span>
        </span>
        {placing && <span className="dash-trade-btn-loading" aria-hidden />}
      </button>
    </div>
  );
}
