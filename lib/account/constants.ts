export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

/** Minimum deposit amount (USD). Minimum withdrawal amount (KES). */
export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_KES = 100;

function kesPerUsdRate(kesPerUsd: number): number {
  return Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
}

function usdToKes(usd: number, kesPerUsd: number): number {
  return Math.round(usd * kesPerUsdRate(kesPerUsd));
}

function kesToUsd(kes: number, kesPerUsd: number): number {
  const rate = kesPerUsdRate(kesPerUsd);
  const usd = Math.round((kes / rate) * 100) / 100;
  if (usd <= 0 && kes > 0) return 0.01;
  return usd;
}

export function minDepositKes(kesPerUsd = 130): number {
  return usdToKes(MIN_DEPOSIT_USD, kesPerUsd);
}

export function minDepositUsd(_kesPerUsd = 130): number {
  return MIN_DEPOSIT_USD;
}

export function minDepositLabel(kesPerUsd = 130): string {
  return `$${MIN_DEPOSIT_USD} (KSh ${minDepositKes(kesPerUsd).toLocaleString()})`;
}

export function minWithdrawalKes(_kesPerUsd = 130): number {
  return MIN_WITHDRAWAL_KES;
}

export function minWithdrawalUsd(kesPerUsd = 130): number {
  return kesToUsd(MIN_WITHDRAWAL_KES, kesPerUsd);
}

export function minWithdrawalLabel(kesPerUsd = 130): string {
  return `KSh ${MIN_WITHDRAWAL_KES.toLocaleString()} (~$${minWithdrawalUsd(kesPerUsd).toFixed(2)})`;
}
