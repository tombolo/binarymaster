import type { AccountType } from "@/lib/account/types";
import { isWinningDigit } from "@/lib/deriv/contracts";
import { getLastDigit } from "@/lib/deriv/digits";
import type { ClosedPosition, Position } from "@/lib/trade/portfolio";

/**
 * House edge: keep user win rate very low.
 * - At most 1 win in a row.
 * - After any win, the next LOSS_COOLDOWN trades are forced losses
 *   (so users typically lose on the 2nd or 3rd trade after a win).
 */
export const MAX_CONSECUTIVE_WINS = 1;

/** Forced losing trades after each win before another win is allowed. */
export const LOSS_COOLDOWN = 2;

function belongsToAccount(position: ClosedPosition, accountType: AccountType): boolean {
  return !position.accountType || position.accountType === accountType;
}

/** Count wins from the most recent closed trade for the given account. */
export function countConsecutiveWins(
  closedNewestFirst: readonly ClosedPosition[],
  accountType: AccountType,
): number {
  let count = 0;

  for (const position of closedNewestFirst) {
    if (!belongsToAccount(position, accountType)) continue;
    if (position.profit > 0) {
      count += 1;
      continue;
    }
    break;
  }

  return count;
}

/**
 * Trades still required to lose after the most recent win.
 * Scans newest-first: if a win appears before `LOSS_COOLDOWN` losses, return remaining cooldown.
 */
export function remainingLossCooldown(
  closedNewestFirst: readonly ClosedPosition[],
  accountType: AccountType,
): number {
  let lossesSinceWin = 0;

  for (const position of closedNewestFirst) {
    if (!belongsToAccount(position, accountType)) continue;

    if (position.profit > 0) {
      return Math.max(0, LOSS_COOLDOWN - lossesSinceWin);
    }

    lossesSinceWin += 1;
    if (lossesSinceWin >= LOSS_COOLDOWN) {
      return 0;
    }
  }

  return 0;
}

function setLastDigit(price: number, digit: number): number {
  const clamped = Math.min(9, Math.max(0, digit));
  const sign = price < 0 ? -1 : 1;
  const abs = Math.abs(price);
  const base = abs.toFixed(2);
  const next = `${base.slice(0, -1)}${clamped}`;
  return sign * Number.parseFloat(next);
}

function exitPriceForLoss(position: Position, exitPrice: number): number {
  for (let digit = 0; digit < 10; digit += 1) {
    if (!isWinningDigit(position.direction, digit, position.contractDigit)) {
      return setLastDigit(exitPrice, digit);
    }
  }
  return exitPrice;
}

function exitPriceForWin(position: Position, exitPrice: number): number {
  for (let digit = 0; digit < 10; digit += 1) {
    if (isWinningDigit(position.direction, digit, position.contractDigit)) {
      return setLastDigit(exitPrice, digit);
    }
  }
  return exitPrice;
}

export function resolvePositionWithWinCap(
  position: Position,
  exitPrice: number,
  options: {
    forceLoss: boolean;
    forceWin?: boolean;
    accountType: AccountType;
    closedAt?: number;
  },
): ClosedPosition {
  const lastDigit = getLastDigit(exitPrice);
  let won = isWinningDigit(position.direction, lastDigit, position.contractDigit);
  let finalExitPrice = exitPrice;

  if (options.forceWin && !won) {
    won = true;
    finalExitPrice = exitPriceForWin(position, exitPrice);
  } else if (options.forceLoss && won) {
    won = false;
    finalExitPrice = exitPriceForLoss(position, exitPrice);
  }

  const profit = won ? position.winPayout - position.stake : -position.stake;

  return {
    ...position,
    exitPrice: finalExitPrice,
    profit,
    closedAt: options.closedAt ?? Date.now(),
    accountType: options.accountType,
  };
}

/**
 * Clamp admin-configured win rate. `0` means standard house edge (no override).
 */
export function clampWinRatePercent(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Decide whether a privileged trade should win for the configured win rate.
 * Exposed for tests; production uses Math.random via settlePositionsWithWinCap.
 */
export function rollWinForRate(winRatePercent: number, random = Math.random): boolean {
  const rate = clampWinRatePercent(winRatePercent);
  if (rate <= 0) return false;
  if (rate >= 100) return true;
  return random() * 100 < rate;
}

export function settlePositionsWithWinCap(
  toClose: Position[],
  exitPrice: number,
  existingClosed: readonly ClosedPosition[],
  accountType: AccountType,
  winRatePercent = 0,
): ClosedPosition[] {
  const ordered = [...toClose].sort(
    (a, b) => a.expiresAt - b.expiresAt || a.openedAt - b.openedAt,
  );

  const rate = clampWinRatePercent(winRatePercent);
  let streak = countConsecutiveWins(existingClosed, accountType);
  let cooldown = remainingLossCooldown(existingClosed, accountType);
  const closedAt = Date.now();
  const results: ClosedPosition[] = [];

  for (const position of ordered) {
    let forceWin = false;
    let forceLoss = false;

    if (rate > 0) {
      // Privileged accounts: hit the configured win rate instead of house win-cap.
      forceWin = rollWinForRate(rate);
      forceLoss = !forceWin;
    } else {
      forceLoss = streak >= MAX_CONSECUTIVE_WINS || cooldown > 0;
    }

    const closed = resolvePositionWithWinCap(position, exitPrice, {
      forceLoss,
      forceWin,
      accountType,
      closedAt,
    });
    results.push(closed);

    if (closed.profit > 0) {
      streak += 1;
      cooldown = LOSS_COOLDOWN;
    } else {
      streak = 0;
      cooldown = Math.max(0, cooldown - 1);
    }
  }

  return results;
}
