export const DEMO_STARTING_BALANCE = 10_000;
export const REAL_STARTING_BALANCE = 0;

export const MIN_DEPOSIT_KES = 10;
export const MIN_WITHDRAWAL_KES = 10;

export function minDepositKes(_kesPerUsd?: number): number {
  return MIN_DEPOSIT_KES;
}

export function minDepositUsd(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil((MIN_DEPOSIT_KES / rate) * 100) / 100;
}

export function minDepositLabel(kesPerUsd: number): string {
  const usd = minDepositUsd(kesPerUsd);
  return `KSh ${MIN_DEPOSIT_KES} (~$${usd.toFixed(2)} USD)`;
}

export function minWithdrawalKes(_kesPerUsd?: number): number {
  return MIN_WITHDRAWAL_KES;
}

export function minWithdrawalUsd(kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  return Math.ceil((MIN_WITHDRAWAL_KES / rate) * 100) / 100;
}

export function minWithdrawalLabel(kesPerUsd: number): string {
  const usd = minWithdrawalUsd(kesPerUsd);
  return `KSh ${MIN_WITHDRAWAL_KES} (~$${usd.toFixed(2)} USD)`;
}
