import { ObjectId } from "mongodb";

import { getDb } from "@/lib/db/mongodb";
import { searchRegex } from "@/lib/admin/search";
import type { MpesaDepositStatus } from "@/lib/payments/mpesa-deposits";
import type { WithdrawalStatus } from "@/lib/payments/withdrawals";

const DEPOSITS_COLLECTION = "mpesa_deposits";
const WITHDRAWALS_COLLECTION = "withdrawal_requests";
const USERS_COLLECTION = "users";

export type AdminDepositRow = {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  phone: string;
  amountKes: number;
  amountUsd: number;
  status: MpesaDepositStatus;
  mpesaReceiptNumber: string | null;
  resultCode: number | null;
  resultDesc: string | null;
  createdAt: number;
  completedAt: number | null;
};

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  realBalance: number;
  demoBalance: number;
  createdAt: string;
};

export type AdminWithdrawalRow = {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  phone: string | null;
  amountKes: number;
  amountUsd: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt: number | null;
  mpesaResultCode: number | null;
  mpesaResultDesc: string | null;
  mpesaTransactionId: string | null;
  mpesaConversationId: string | null;
};

export type AdminStats = {
  totalUsers: number;
  /** Sum of completed M-Pesa deposit USD (excludes trading profits). */
  totalRealBalanceUsd: number;
  depositsCompleted: number;
  depositsPending: number;
  depositsFailed: number;
  totalDepositedKes: number;
  totalDepositedUsd: number;
  withdrawalsPending: number;
  withdrawalsApproved: number;
  withdrawalsRejected: number;
};

type DepositDoc = {
  _id: ObjectId;
  userId: ObjectId;
  phone: string;
  amountKes: number;
  amountUsd: number;
  status: MpesaDepositStatus;
  mpesaReceiptNumber?: string | null;
  resultCode?: number | null;
  resultDesc?: string | null;
  createdAt: number;
  completedAt?: number | null;
};

type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  phone?: string;
  realBalance?: number;
  demoBalance?: number;
  createdAt: Date;
};

type WithdrawalDoc = {
  _id: ObjectId;
  userId: ObjectId;
  amount: number;
  amountKes?: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt?: number | null;
  mpesaPhone?: string;
  mpesaResultCode?: number | null;
  mpesaResultDesc?: string | null;
  mpesaTransactionId?: string | null;
  mpesaConversationId?: string | null;
};

async function matchingUserIds(search: string): Promise<ObjectId[]> {
  const regex = searchRegex(search);
  if (!regex) return [];

  const db = await getDb();
  const users = await db
    .collection<UserDoc>(USERS_COLLECTION)
    .find({
      $or: [{ name: regex }, { email: regex }, { phone: regex }],
    })
    .project({ _id: 1 })
    .toArray();

  return users.map((user) => user._id);
}

export async function listAdminDeposits(options?: {
  status?: MpesaDepositStatus | "all";
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ deposits: AdminDepositRow[]; total: number }> {
  const db = await getDb();
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);
  const status = options?.status ?? "all";
  const regex = searchRegex(options?.search ?? "");

  const filter: Record<string, unknown> = status === "all" ? {} : { status };

  if (regex) {
    const userIds = await matchingUserIds(options?.search ?? "");
    const orClause: Record<string, unknown>[] = [{ phone: regex }, { mpesaReceiptNumber: regex }];
    if (userIds.length > 0) {
      orClause.push({ userId: { $in: userIds } });
    }
    filter.$or = orClause;
  }

  const [docs, total] = await Promise.all([
    db
      .collection<DepositDoc>(DEPOSITS_COLLECTION)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    db.collection(DEPOSITS_COLLECTION).countDocuments(filter),
  ]);

  const userIds = [...new Set(docs.map((doc) => doc.userId.toHexString()))];
  const users =
    userIds.length > 0
      ? await db
          .collection<UserDoc>(USERS_COLLECTION)
          .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } })
          .project({ name: 1, email: 1 })
          .toArray()
      : [];

  const userMap = new Map(users.map((user) => [user._id.toHexString(), user]));

  const deposits: AdminDepositRow[] = docs.map((doc) => {
    const user = userMap.get(doc.userId.toHexString());
    return {
      id: doc._id.toHexString(),
      userId: doc.userId.toHexString(),
      userName: user?.name ?? null,
      userEmail: user?.email ?? null,
      phone: doc.phone,
      amountKes: doc.amountKes,
      amountUsd: doc.amountUsd,
      status: doc.status,
      mpesaReceiptNumber: doc.mpesaReceiptNumber ?? null,
      resultCode: doc.resultCode ?? null,
      resultDesc: doc.resultDesc ?? null,
      createdAt: doc.createdAt,
      completedAt: doc.completedAt ?? null,
    };
  });

  return { deposits, total };
}

export async function listAdminUsers(options?: {
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: AdminUserRow[]; total: number }> {
  const db = await getDb();
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);
  const regex = searchRegex(options?.search ?? "");

  const filter: Record<string, unknown> = regex
    ? { $or: [{ name: regex }, { email: regex }, { phone: regex }] }
    : {};

  const [docs, total] = await Promise.all([
    db
      .collection<UserDoc>(USERS_COLLECTION)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    db.collection(USERS_COLLECTION).countDocuments(filter),
  ]);

  const users: AdminUserRow[] = docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone ?? null,
    realBalance: doc.realBalance ?? 0,
    demoBalance: doc.demoBalance ?? 0,
    createdAt: doc.createdAt.toISOString(),
  }));

  return { users, total };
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
    const userIds = await matchingUserIds(options?.search ?? "");
    const orClause: Record<string, unknown>[] = [{ mpesaPhone: regex }];
    if (userIds.length > 0) {
      orClause.push({ userId: { $in: userIds } });
    }
    filter.$or = orClause;
  }

  const [docs, total] = await Promise.all([
    db
      .collection<WithdrawalDoc>(WITHDRAWALS_COLLECTION)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    db.collection(WITHDRAWALS_COLLECTION).countDocuments(filter),
  ]);

  const userIds = [...new Set(docs.map((doc) => doc.userId.toHexString()))];
  const users =
    userIds.length > 0
      ? await db
          .collection<UserDoc>(USERS_COLLECTION)
          .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } })
          .project({ name: 1, email: 1, phone: 1 })
          .toArray()
      : [];

  const userMap = new Map(users.map((user) => [user._id.toHexString(), user]));

  const withdrawals: AdminWithdrawalRow[] = docs.map((doc) => {
    const user = userMap.get(doc.userId.toHexString());
    const amountKes = doc.amountKes ?? Math.round(doc.amount * 130);
    return {
      id: doc._id.toHexString(),
      userId: doc.userId.toHexString(),
      userName: user?.name ?? null,
      userEmail: user?.email ?? null,
      phone: doc.mpesaPhone ?? user?.phone ?? null,
      amountKes,
      amountUsd: doc.amount,
      status: doc.status,
      createdAt: doc.createdAt,
      processedAt: doc.processedAt ?? null,
      mpesaResultCode: doc.mpesaResultCode ?? null,
      mpesaResultDesc: doc.mpesaResultDesc ?? null,
      mpesaTransactionId: doc.mpesaTransactionId ?? null,
      mpesaConversationId: doc.mpesaConversationId ?? null,
    };
  });

  return { withdrawals, total };
}

export async function getAdminStats(): Promise<AdminStats> {
  const db = await getDb();

  const [totalUsers, depositStats, withdrawalStats] = await Promise.all([
    db.collection(USERS_COLLECTION).countDocuments({}),
    db
      .collection(DEPOSITS_COLLECTION)
      .aggregate<{
        _id: MpesaDepositStatus;
        count: number;
        kes: number;
        usd: number;
      }>([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            kes: { $sum: "$amountKes" },
            usd: { $sum: "$amountUsd" },
          },
        },
      ])
      .toArray(),
    db
      .collection(WITHDRAWALS_COLLECTION)
      .aggregate<{ _id: WithdrawalStatus; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const byStatus = new Map(depositStats.map((row) => [row._id, row]));
  const completed = byStatus.get("completed");
  const totalDepositedUsd = completed?.usd ?? 0;
  const byWithdrawalStatus = new Map(withdrawalStats.map((row) => [row._id, row.count]));

  return {
    totalUsers,
    totalRealBalanceUsd: totalDepositedUsd,
    depositsCompleted: byStatus.get("completed")?.count ?? 0,
    depositsPending: byStatus.get("pending")?.count ?? 0,
    depositsFailed: byStatus.get("failed")?.count ?? 0,
    totalDepositedKes: completed?.kes ?? 0,
    totalDepositedUsd: completed?.usd ?? 0,
    withdrawalsPending: byWithdrawalStatus.get("pending") ?? 0,
    withdrawalsApproved: byWithdrawalStatus.get("approved") ?? 0,
    withdrawalsRejected: byWithdrawalStatus.get("rejected") ?? 0,
  };
}
