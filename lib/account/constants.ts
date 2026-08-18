export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

/** Minimum M-Pesa deposit and withdrawal amounts (KES). */
export const MIN_DEPOSIT_KES = 10;
export const MIN_WITHDRAWAL_KES = 10;

function kesPerUsdRate(kesPerUsd: number): number {
  return Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
}

function kesToUsd(kes: number, kesPerUsd: number): number {
  const usd = Math.round((kes / kesPerUsdRate(kesPerUsd)) * 100) / 100;
  if (usd <= 0 && kes > 0) return 0.01;
  return usd;
}

export function minDepositKes(_kesPerUsd = 130): number {
  return MIN_DEPOSIT_KES;
}

export function minDepositUsd(kesPerUsd = 130): number {
  return kesToUsd(MIN_DEPOSIT_KES, kesPerUsd);
}

export function minDepositLabel(_kesPerUsd = 130): string {
  return `KSh ${MIN_DEPOSIT_KES.toLocaleString()}`;
}

export function minWithdrawalKes(_kesPerUsd = 130): number {
  return MIN_WITHDRAWAL_KES;
}

export function minWithdrawalUsd(kesPerUsd = 130): number {
  return kesToUsd(MIN_WITHDRAWAL_KES, kesPerUsd);
}

export function minWithdrawalLabel(_kesPerUsd = 130): string {
  return `KSh ${MIN_WITHDRAWAL_KES.toLocaleString()}`;
}
