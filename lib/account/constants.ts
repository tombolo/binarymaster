export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_KES = 10;

export function minDepositKes(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil(MIN_DEPOSIT_USD * rate);
}

export function minWithdrawalUsd(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil((MIN_WITHDRAWAL_KES / rate) * 100) / 100;
}

export function minWithdrawalLabel(kesPerUsd: number): string {
  const usd = minWithdrawalUsd(kesPerUsd);
  return `KSh ${MIN_WITHDRAWAL_KES} (~$${usd.toFixed(2)} USD)`;
}
