import { ObjectId } from "mongodb";

import type { AccountType } from "@/lib/account/types";
import { unlockWithdrawals } from "@/lib/account/withdrawal-lock";
import type { ClosedPosition, Transaction } from "@/lib/trade/portfolio";
import { getDb } from "@/lib/db/mongodb";

const CLOSED_TRADES_COLLECTION = "closed_trades";
const TRANSACTIONS_COLLECTION = "transactions";
const MAX_CLOSED_TRADES = 300;
const MAX_TRANSACTIONS = 200;

type ClosedTradeDocument = ClosedPosition & {
  userId: ObjectId;
  accountType: AccountType;
};

type TransactionDocument = Transaction & {
  userId: ObjectId;
};

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

function toClosedPosition(doc: ClosedTradeDocument): ClosedPosition {
  return {
    id: doc.id,
    symbol: doc.symbol,
    displayName: doc.displayName,
    direction: doc.direction,
    stake: doc.stake,
    entryPrice: doc.entryPrice,
    targetProfit: doc.targetProfit,
    stopLoss: doc.stopLoss,
    winPayout: doc.winPayout,
    profitPercent: doc.profitPercent,
    proposalId: doc.proposalId ?? null,
    contractDigit: doc.contractDigit ?? null,
    openedAt: doc.openedAt,
    expiresAt: doc.expiresAt,
    exitPrice: doc.exitPrice,
    profit: doc.profit,
    closedAt: doc.closedAt,
    accountType: doc.accountType,
  };
}

function toTransaction(doc: TransactionDocument): Transaction {
  return {
    id: doc.id,
    type: doc.type,
    amount: doc.amount,
    createdAt: doc.createdAt,
    status: doc.status,
    processedAt: doc.processedAt ?? null,
  };
}

export async function ensureTradingIndexes() {
  const db = await getDb();
  await db
    .collection(CLOSED_TRADES_COLLECTION)
    .createIndex({ userId: 1, id: 1 }, { unique: true });
  await db
    .collection(CLOSED_TRADES_COLLECTION)
    .createIndex({ userId: 1, closedAt: -1 });
  await db
    .collection(TRANSACTIONS_COLLECTION)
    .createIndex({ userId: 1, id: 1 }, { unique: true });
  await db
    .collection(TRANSACTIONS_COLLECTION)
    .createIndex({ userId: 1, createdAt: -1 });
}

export async function getTradeHistory(userId: string): Promise<{
  closedPositions: ClosedPosition[];
  transactions: Transaction[];
}> {
  const _id = parseUserId(userId);
  const db = await getDb();

  const [closedDocs, transactionDocs] = await Promise.all([
    db
      .collection<ClosedTradeDocument>(CLOSED_TRADES_COLLECTION)
      .find({ userId: _id })
      .sort({ closedAt: -1 })
      .limit(MAX_CLOSED_TRADES)
      .toArray(),
    db
      .collection<TransactionDocument>(TRANSACTIONS_COLLECTION)
      .find({ userId: _id })
      .sort({ createdAt: -1 })
      .limit(MAX_TRANSACTIONS)
      .toArray(),
  ]);

  return {
    closedPositions: closedDocs.map(toClosedPosition),
    transactions: transactionDocs.map(toTransaction),
  };
}

export async function saveClosedTrades(
  userId: string,
  accountType: AccountType,
  trades: ClosedPosition[],
): Promise<void> {
  if (trades.length === 0) return;

  const _id = parseUserId(userId);
  const db = await getDb();
  const collection = db.collection<ClosedTradeDocument>(CLOSED_TRADES_COLLECTION);

  await Promise.all(
    trades.map((trade) =>
      collection.updateOne(
        { userId: _id, id: trade.id },
        {
          $set: {
            ...trade,
            userId: _id,
            accountType,
          },
        },
        { upsert: true },
      ),
    ),
  );

  // Completing a real trade clears withdrawal locks from admin credits / M-Pesa deposits.
  if (accountType === "real") {
    await unlockWithdrawals(userId);
  }
}

export async function saveTransaction(userId: string, transaction: Transaction): Promise<void> {
  const _id = parseUserId(userId);
  const db = await getDb();

  await db.collection<TransactionDocument>(TRANSACTIONS_COLLECTION).updateOne(
    { userId: _id, id: transaction.id },
    {
      $set: {
        ...transaction,
        userId: _id,
      },
    },
    { upsert: true },
  );
}
