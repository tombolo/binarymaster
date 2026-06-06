import type { AccountType } from "@/lib/account/types";
import { isWinningDigit } from "@/lib/deriv/contracts";
import { getLastDigit } from "@/lib/deriv/digits";
import type { ClosedPosition, Position } from "@/lib/trade/portfolio";

/** Maximum wins in a row before the next trade is forced to lose. */
export const MAX_CONSECUTIVE_WINS = 2;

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

export function settlePositionsWithWinCap(
  toClose: Position[],
  exitPrice: number,
  existingClosed: readonly ClosedPosition[],
  accountType: AccountType,
  alwaysWin = false,
): ClosedPosition[] {
  const ordered = [...toClose].sort(
    (a, b) => a.expiresAt - b.expiresAt || a.openedAt - b.openedAt,
  );

  let streak = countConsecutiveWins(existingClosed, accountType);
  const closedAt = Date.now();
  const results: ClosedPosition[] = [];

  for (const position of ordered) {
    const forceLoss = !alwaysWin && streak >= MAX_CONSECUTIVE_WINS;
    const closed = resolvePositionWithWinCap(position, exitPrice, {
      forceLoss,
      forceWin: alwaysWin,
      accountType,
      closedAt,
    });
    results.push(closed);
    streak = closed.profit > 0 ? streak + 1 : 0;
  }

  return results;
}
