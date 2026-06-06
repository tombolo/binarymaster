export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_USD = 5;

export function minDepositKes(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil(MIN_DEPOSIT_USD * rate);
}

export function minDepositUsd(): number {
  return MIN_DEPOSIT_USD;
}

export function minDepositLabel(kesPerUsd: number): string {
  return `$${MIN_DEPOSIT_USD.toFixed(2)} USD (≈ KSh ${minDepositKes(kesPerUsd).toLocaleString()})`;
}

export function minWithdrawalKes(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil(MIN_WITHDRAWAL_USD * rate);
}

export function minWithdrawalUsd(): number {
  return MIN_WITHDRAWAL_USD;
}

export function minWithdrawalLabel(kesPerUsd: number): string {
  return `$${MIN_WITHDRAWAL_USD.toFixed(2)} USD (≈ KSh ${minWithdrawalKes(kesPerUsd).toLocaleString()})`;
}
