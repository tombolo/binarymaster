import { ObjectId } from "mongodb";

import { MIN_WITHDRAWAL_USD } from "@/lib/account/constants";
import { getRealBalance, setRealBalance } from "@/lib/account/real-balance";
import { hasInstantWithdrawals } from "@/lib/auth/privileged-users";
import { getDb } from "@/lib/db/mongodb";
import { searchRegex } from "@/lib/admin/search";
import { saveTransaction } from "@/lib/trading/mongo-history";
import type { Transaction, TransactionStatus } from "@/lib/trade/portfolio";

const COLLECTION = "withdrawal_requests";

export type WithdrawalStatus = "pending" | "approved" | "rejected";

export type WithdrawalRecord = {
  id: string;
  userId: string;
  amount: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt: number | null;
};

type WithdrawalDocument = {
  _id: ObjectId;
  userId: ObjectId;
  amount: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt?: number | null;
};

export type AdminWithdrawalRow = {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  phone: string | null;
  amount: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt: number | null;
  userRealBalance: number;
};

type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  phone?: string;
  realBalance?: number;
};

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

function toRecord(doc: WithdrawalDocument): WithdrawalRecord {
  return {
    id: doc._id.toHexString(),
    userId: doc.userId.toHexString(),
    amount: doc.amount,
    status: doc.status,
    createdAt: doc.createdAt,
    processedAt: doc.processedAt ?? null,
  };
}

export async function ensureWithdrawalIndexes() {
  const db = await getDb();
  await db.collection(COLLECTION).createIndex({ userId: 1, createdAt: -1 });
  await db.collection(COLLECTION).createIndex({ status: 1, createdAt: -1 });
}

export async function getPendingWithdrawalTotal(userId: string): Promise<number> {
  const db = await getDb();
  const _id = parseUserId(userId);
  const rows = await db
    .collection<WithdrawalDocument>(COLLECTION)
    .aggregate<{ total: number }>([
      { $match: { userId: _id, status: "pending" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])
    .toArray();

  return rows[0]?.total ?? 0;
}

export async function createWithdrawalRequest(
  userId: string,
  amount: number,
): Promise<{ request: WithdrawalRecord; transaction: Transaction; message: string }> {
  await ensureWithdrawalIndexes();

  const normalized = Math.round(amount * 100) / 100;
  if (normalized < MIN_WITHDRAWAL_USD) {
    throw new Error(`Minimum withdrawal is $${MIN_WITHDRAWAL_USD.toFixed(2)}`);
  }
  if (normalized <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  const balance = await getRealBalance(userId);
  const pendingTotal = await getPendingWithdrawalTotal(userId);
  const available = Math.round((balance - pendingTotal) * 100) / 100;

  if (normalized > available) {
    throw new Error(
      pendingTotal > 0
        ? `Insufficient available balance. You have $${pendingTotal.toFixed(2)} in pending withdrawals.`
        : "Insufficient real balance",
    );
  }

  const db = await getDb();
  const _id = parseUserId(userId);
  const now = Date.now();
  const doc: WithdrawalDocument = {
    _id: new ObjectId(),
    userId: _id,
    amount: normalized,
    status: "pending",
    createdAt: now,
    processedAt: null,
  };

  await db.collection<WithdrawalDocument>(COLLECTION).insertOne(doc);

  const transaction: Transaction = {
    id: doc._id.toHexString(),
    type: "withdraw",
    amount: normalized,
    status: "pending",
    createdAt: now,
  };

  await saveTransaction(userId, transaction);

  const userDoc = await db
    .collection<UserDoc>("users")
    .findOne({ _id }, { projection: { email: 1 } });

  if (userDoc && hasInstantWithdrawals(userDoc.email)) {
    const approved = await approveWithdrawalRequest(doc._id.toHexString());
    const processedAt = approved.processedAt ?? Date.now();

    return {
      request: approved,
      transaction: {
        ...transaction,
        status: "completed",
        processedAt,
      },
      message: `Your $${normalized.toFixed(2)} withdrawal has been processed.`,
    };
  }

  return {
    request: toRecord(doc),
    transaction,
    message: `Withdrawal request submitted successfully. Your $${normalized.toFixed(2)} withdrawal is pending admin approval.`,
  };
}

async function updateWithdrawalTransactionStatus(
  userId: string,
  withdrawalId: string,
  status: TransactionStatus,
  processedAt: number,
) {
  const db = await getDb();
  const _id = parseUserId(userId);

  await db.collection(COLLECTION).updateOne(
    { _id: new ObjectId(withdrawalId), userId: _id },
    { $set: { status: status === "completed" ? "approved" : "rejected", processedAt } },
  );

  await db.collection("transactions").updateOne(
    { userId: _id, id: withdrawalId },
    { $set: { status, processedAt } },
  );
}

export async function approveWithdrawalRequest(withdrawalId: string): Promise<WithdrawalRecord> {
  if (!ObjectId.isValid(withdrawalId)) {
    throw new Error("Invalid withdrawal id");
  }

  const db = await getDb();
  const doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: new ObjectId(withdrawalId),
  });

  if (!doc) {
    throw new Error("Withdrawal not found");
  }
  if (doc.status !== "pending") {
    throw new Error("Withdrawal is no longer pending");
  }

  const userId = doc.userId.toHexString();
  const balance = await getRealBalance(userId);
  if (doc.amount > balance) {
    throw new Error("User no longer has sufficient balance to approve this withdrawal");
  }

  const nextBalance = Math.round((balance - doc.amount) * 100) / 100;
  await setRealBalance(userId, nextBalance);

  const processedAt = Date.now();
  await updateWithdrawalTransactionStatus(userId, withdrawalId, "completed", processedAt);

  const updated = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: doc._id,
  });

  return toRecord(updated ?? { ...doc, status: "approved", processedAt });
}

export async function rejectWithdrawalRequest(withdrawalId: string): Promise<WithdrawalRecord> {
  if (!ObjectId.isValid(withdrawalId)) {
    throw new Error("Invalid withdrawal id");
  }

  const db = await getDb();
  const doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: new ObjectId(withdrawalId),
  });

  if (!doc) {
    throw new Error("Withdrawal not found");
  }
  if (doc.status !== "pending") {
    throw new Error("Withdrawal is no longer pending");
  }

  const userId = doc.userId.toHexString();
  const processedAt = Date.now();
  await updateWithdrawalTransactionStatus(userId, withdrawalId, "rejected", processedAt);

  const updated = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: doc._id,
  });

  return toRecord(updated ?? { ...doc, status: "rejected", processedAt });
}

export async function listAdminWithdrawals(options?: {
  status?: WithdrawalStatus | "all";
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ withdrawals: AdminWithdrawalRow[]; total: number }> {
  const db = await getDb();
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);
  const status = options?.status ?? "all";
  const regex = searchRegex(options?.search ?? "");

  const filter: Record<string, unknown> = status === "all" ? {} : { status };

  if (regex) {
    const users = await db
      .collection<UserDoc>("users")
      .find({
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      })
      .project({ _id: 1 })
      .toArray();
    const userIds = users.map((user) => user._id);
    if (userIds.length === 0) {
      return { withdrawals: [], total: 0 };
    }
    filter.userId = { $in: userIds };
  }

  const [docs, total] = await Promise.all([
    db
      .collection<WithdrawalDocument>(COLLECTION)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    db.collection(COLLECTION).countDocuments(filter),
  ]);

  const userIds = [...new Set(docs.map((doc) => doc.userId.toHexString()))];
  const users =
    userIds.length > 0
      ? await db
          .collection<UserDoc>("users")
          .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } })
          .project({ name: 1, email: 1, phone: 1, realBalance: 1 })
          .toArray()
      : [];

  const userMap = new Map(users.map((user) => [user._id.toHexString(), user]));

  const withdrawals: AdminWithdrawalRow[] = docs.map((doc) => {
    const user = userMap.get(doc.userId.toHexString());
    return {
      id: doc._id.toHexString(),
      userId: doc.userId.toHexString(),
      userName: user?.name ?? null,
      userEmail: user?.email ?? null,
      phone: user?.phone ?? null,
      amount: doc.amount,
      status: doc.status,
      createdAt: doc.createdAt,
      processedAt: doc.processedAt ?? null,
      userRealBalance: user?.realBalance ?? 0,
    };
  });

  return { withdrawals, total };
}

export async function countPendingWithdrawals(): Promise<number> {
  const db = await getDb();
  return db.collection(COLLECTION).countDocuments({ status: "pending" });
}
