export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

/** Minimum M-Pesa deposit and withdrawal amounts (USD). */
export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_USD = 5;

function kesPerUsdRate(kesPerUsd: number): number {
  return Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
}

function usdToKes(usd: number, kesPerUsd: number): number {
  return Math.round(usd * kesPerUsdRate(kesPerUsd));
}

export function minDepositKes(kesPerUsd = 130): number {
  return usdToKes(MIN_DEPOSIT_USD, kesPerUsd);
}

export function minDepositUsd(_kesPerUsd?: number): number {
  return MIN_DEPOSIT_USD;
}

export function minDepositLabel(kesPerUsd = 130): string {
  return `$${MIN_DEPOSIT_USD.toFixed(2)} (KSh ${minDepositKes(kesPerUsd).toLocaleString()})`;
}

export function minWithdrawalKes(kesPerUsd = 130): number {
  return usdToKes(MIN_WITHDRAWAL_USD, kesPerUsd);
}

export function minWithdrawalUsd(_kesPerUsd?: number): number {
  return MIN_WITHDRAWAL_USD;
}

export function minWithdrawalLabel(kesPerUsd = 130): string {
  return `$${MIN_WITHDRAWAL_USD.toFixed(2)} (KSh ${minWithdrawalKes(kesPerUsd).toLocaleString()})`;
}
