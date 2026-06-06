export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

export const MIN_DEPOSIT_USD = 5;
export const MIN_WITHDRAWAL_USD = 5;

export function minDepositKes(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil(MIN_DEPOSIT_USD * rate);
}
