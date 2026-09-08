export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

/** Minimum deposit and withdrawal amounts (USD). */
export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_USD = 5;

/** Shown when withdrawals are locked after admin credit / M-Pesa deposit. */
export const WITHDRAWALS_LOCKED_MESSAGE =
  "Withdrawals are locked until you complete a real trade.";

function kesPerUsdRate(kesPerUsd: number): number {
  return Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
}

function usdToKes(usd: number, kesPerUsd: number): number {
  return Math.round(usd * kesPerUsdRate(kesPerUsd));
}

export function minDepositKes(kesPerUsd = 130): number {
  return usdToKes(MIN_DEPOSIT_USD, kesPerUsd);
}

export function minDepositUsd(_kesPerUsd = 130): number {
  return MIN_DEPOSIT_USD;
}

export function minDepositLabel(_kesPerUsd = 130): string {
  return `$${MIN_DEPOSIT_USD}`;
}

export function minWithdrawalKes(kesPerUsd = 130): number {
  return usdToKes(MIN_WITHDRAWAL_USD, kesPerUsd);
}

export function minWithdrawalUsd(_kesPerUsd = 130): number {
  return MIN_WITHDRAWAL_USD;
}

export function minWithdrawalLabel(_kesPerUsd = 130): string {
  return `$${MIN_WITHDRAWAL_USD}`;
}
