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

export function minDepositUsd(): number {
  return MIN_DEPOSIT_USD;
}

export function minDepositLabel(kesPerUsd = 130): string {
  const kes = minDepositKes(kesPerUsd);
  return `$${MIN_DEPOSIT_USD} (KSh ${kes.toLocaleString()})`;
}

export function minWithdrawalKes(kesPerUsd = 130): number {
  return usdToKes(MIN_WITHDRAWAL_USD, kesPerUsd);
}

export function minWithdrawalUsd(): number {
  return MIN_WITHDRAWAL_USD;
}

export function minWithdrawalLabel(kesPerUsd = 130): string {
  const kes = minWithdrawalKes(kesPerUsd);
  return `$${MIN_WITHDRAWAL_USD} (KSh ${kes.toLocaleString()})`;
}
