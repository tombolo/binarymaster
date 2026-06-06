import { ObjectId } from "mongodb";

import { minWithdrawalLabel, MIN_WITHDRAWAL_KES } from "@/lib/account/constants";
import { getRealBalance, setRealBalance } from "@/lib/account/real-balance";
import { hasInstantWithdrawals } from "@/lib/auth/privileged-users";
import { getDb } from "@/lib/db/mongodb";
import { searchRegex } from "@/lib/admin/search";
import { initiateB2cPayout } from "@/lib/mpesa/b2c";
import { getMpesaB2cConfig, isMpesaB2cConfigured, kesToUsd, resolveKesPerUsd, usdToKes } from "@/lib/mpesa/config";
import { maskPhone } from "@/lib/mpesa/logger";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import {
  withdrawalError,
  withdrawalLog,
  withdrawalRequestId,
} from "@/lib/payments/withdrawal-logger";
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
  /** USD deducted from real balance */
  amount: number;
  amountKes?: number;
  status: WithdrawalStatus;
  createdAt: number;
  processedAt?: number | null;
  mpesaPhone?: string;
  mpesaAmountKes?: number;
  mpesaConversationId?: string;
  mpesaOriginatorConversationId?: string;
  mpesaResultCode?: number | null;
  mpesaResultDesc?: string | null;
  mpesaTransactionId?: string | null;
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
  amountKes: number,
  reqId?: string,
  sessionEmail?: string,
): Promise<{ request: WithdrawalRecord; transaction: Transaction; message: string }> {
  const logId = reqId ?? withdrawalRequestId();
  const normalizedKes = Math.round(amountKes);

  withdrawalLog(
    "create:start",
    { userId, amountKes: normalizedKes, b2cConfigured: isMpesaB2cConfigured(), sessionEmail },
    logId,
  );

  await ensureWithdrawalIndexes();

  const kesPerUsd = resolveKesPerUsd();
  if (normalizedKes < MIN_WITHDRAWAL_KES) {
    withdrawalLog("create:rejected-minimum", { normalizedKes, minKes: MIN_WITHDRAWAL_KES }, logId);
    throw new Error(`Minimum withdrawal is ${minWithdrawalLabel(kesPerUsd)}`);
  }

  const amountUsd = kesToUsd(normalizedKes, kesPerUsd);
  if (amountUsd <= 0) {
    withdrawalLog("create:rejected-zero", { normalizedKes, amountUsd }, logId);
    throw new Error("Amount must be greater than zero");
  }

  const balance = await getRealBalance(userId);
  const pendingTotal = await getPendingWithdrawalTotal(userId);
  const available = Math.round((balance - pendingTotal) * 100) / 100;

  withdrawalLog(
    "create:balance-check",
    {
      balance,
      pendingTotal,
      available,
      requestedUsd: amountUsd,
      requestedKes: normalizedKes,
    },
    logId,
  );

  if (amountUsd > available) {
    withdrawalLog(
      "create:rejected-insufficient",
      { available, requestedUsd: amountUsd, requestedKes: normalizedKes },
      logId,
    );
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
    amount: amountUsd,
    amountKes: normalizedKes,
    status: "pending",
    createdAt: now,
    processedAt: null,
  };

  await db.collection<WithdrawalDocument>(COLLECTION).insertOne(doc);
  withdrawalLog(
    "create:inserted",
    { withdrawalId: doc._id.toHexString(), amountUsd, amountKes: normalizedKes },
    logId,
  );

  const transaction: Transaction = {
    id: doc._id.toHexString(),
    type: "withdraw",
    amount: amountUsd,
    status: "pending",
    createdAt: now,
  };

  await saveTransaction(userId, transaction);

  const userDoc = await db
    .collection<UserDoc>("users")
    .findOne({ _id }, { projection: { email: 1, phone: 1 } });

  const emailForPrivileges = sessionEmail ?? userDoc?.email ?? "";
  const instant = hasInstantWithdrawals(emailForPrivileges);
  withdrawalLog(
    "create:user",
    {
      sessionEmail: sessionEmail ?? null,
      dbEmail: userDoc?.email ?? null,
      emailUsed: emailForPrivileges,
      phone: userDoc?.phone ? maskPhone(userDoc.phone) : null,
      instantWithdrawal: instant,
    },
    logId,
  );

  if (instant) {
    if (!isMpesaB2cConfigured()) {
      withdrawalLog("create:instant-rejected-b2c-not-configured", {}, logId);
      throw new Error(
        "M-Pesa B2C payouts are not configured on the server. Add MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL on Vercel, then redeploy.",
      );
    }
    if (!userDoc?.phone) {
      withdrawalLog("create:instant-rejected-no-phone", { userId }, logId);
      throw new Error("Add an M-Pesa phone number to your account before withdrawing.");
    }

    withdrawalLog("create:instant-approve", { withdrawalId: doc._id.toHexString() }, logId);
    try {
      const approved = await approveWithdrawalRequest(doc._id.toHexString(), logId);
      const processedAt = approved.processedAt ?? Date.now();

      withdrawalLog(
        "create:instant-complete",
        { withdrawalId: approved.id, status: approved.status, processedAt },
        logId,
      );

      return {
        request: approved,
        transaction: {
          ...transaction,
          status: "completed",
          processedAt,
        },
        message: `KSh ${normalizedKes.toLocaleString()} has been sent to your M-Pesa number.`,
      };
    } catch (error) {
      await db.collection(COLLECTION).deleteOne({ _id: doc._id });
      await db.collection("transactions").deleteOne({ userId: _id, id: doc._id.toHexString() });

      withdrawalError(
        "create:instant-failed",
        error,
        { withdrawalId: doc._id.toHexString(), note: "Pending request rolled back after payout failure" },
        logId,
      );
      throw error;
    }
  }

  withdrawalLog("create:pending-admin", { withdrawalId: doc._id.toHexString() }, logId);

  return {
    request: toRecord(doc),
    transaction,
    message: `Withdrawal request submitted. KSh ${normalizedKes.toLocaleString()} is pending admin approval.`,
  };
}

async function disburseWithdrawalViaMpesa(
  withdrawalId: string,
  userId: string,
  amountKes: number,
  phone: string | undefined,
  reqId?: string,
) {
  const normalizedKes = Math.round(amountKes);

  withdrawalLog(
    "disburse:start",
    {
      withdrawalId,
      userId,
      amountKes: normalizedKes,
      phone: phone ? maskPhone(phone) : null,
      b2cConfigured: isMpesaB2cConfigured(),
    },
    reqId,
  );

  if (!isMpesaB2cConfigured()) {
    withdrawalLog("disburse:rejected-not-configured", {}, reqId);
    throw new Error(
      "M-Pesa payouts are not configured. Set MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL, and enable B2C on your Daraja till/paybill.",
    );
  }

  if (!phone) {
    withdrawalLog("disburse:rejected-no-phone", { userId }, reqId);
    throw new Error("Add an M-Pesa phone number to your account before withdrawing.");
  }

  const normalizedPhone = normalizeMpesaPhone(phone);
  if (!normalizedPhone) {
    withdrawalLog("disburse:rejected-invalid-phone", { phone: maskPhone(phone) }, reqId);
    throw new Error("Your account phone number is not a valid M-Pesa number.");
  }

  const b2c = getMpesaB2cConfig();

  withdrawalLog(
    "disburse:b2c-request",
    {
      withdrawalId,
      amountKes: normalizedKes,
      b2cShortCode: b2c.shortCode,
      phone: maskPhone(normalizedPhone),
      resultUrl: b2c.resultUrl,
    },
    reqId,
  );

  try {
    const payout = await initiateB2cPayout({
      phone: normalizedPhone,
      amountKes: normalizedKes,
      withdrawalId,
      remarks: `Passtrades withdrawal ${withdrawalId.slice(-8)}`,
      reqId,
    });

    withdrawalLog(
      "disburse:b2c-queued",
      {
        withdrawalId,
        conversationId: payout.conversationId,
        originatorConversationId: payout.originatorConversationId,
        responseDescription: payout.responseDescription,
        amountKes: payout.amountKes,
      },
      reqId,
    );

    const db = await getDb();
    await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(withdrawalId), userId: parseUserId(userId) },
      {
        $set: {
          mpesaPhone: payout.phone,
          mpesaAmountKes: payout.amountKes,
          mpesaConversationId: payout.conversationId,
          mpesaOriginatorConversationId: payout.originatorConversationId,
        },
      },
    );

    return payout;
  } catch (error) {
    withdrawalError("disburse:b2c-failed", error, { withdrawalId, amountKes: normalizedKes }, reqId);
    throw error;
  }
}

type B2cCallbackPayload = {
  Result?: {
    ResultCode?: number;
    ResultDesc?: string;
    OriginatorConversationID?: string;
    ConversationID?: string;
    TransactionID?: string;
  };
};

export async function processB2cWithdrawalCallback(
  payload: unknown,
  options?: { timedOut?: boolean },
): Promise<void> {
  const result = (payload as B2cCallbackPayload).Result;
  if (!result) return;

  withdrawalLog("b2c-callback:received", {
    timedOut: Boolean(options?.timedOut),
    resultCode: result.ResultCode ?? null,
    resultDesc: result.ResultDesc ?? null,
    originatorConversationId: result.OriginatorConversationID ?? null,
    conversationId: result.ConversationID ?? null,
    transactionId: result.TransactionID ?? null,
  });

  const filter: Record<string, unknown> = {};
  if (result.OriginatorConversationID) {
    filter.mpesaOriginatorConversationId = result.OriginatorConversationID;
  } else if (result.ConversationID) {
    filter.mpesaConversationId = result.ConversationID;
  } else {
    return;
  }

  const db = await getDb();
  await db.collection(COLLECTION).updateOne(filter, {
    $set: {
      mpesaResultCode: result.ResultCode ?? null,
      mpesaResultDesc: result.ResultDesc ?? null,
      mpesaTransactionId: result.TransactionID ?? null,
    },
  });

  withdrawalLog("b2c-callback:stored", { filter, resultCode: result.ResultCode ?? null });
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

export async function approveWithdrawalRequest(
  withdrawalId: string,
  reqId?: string,
): Promise<WithdrawalRecord> {
  const logId = reqId ?? withdrawalRequestId();
  withdrawalLog("approve:start", { withdrawalId }, logId);

  if (!ObjectId.isValid(withdrawalId)) {
    withdrawalLog("approve:rejected-invalid-id", { withdrawalId }, logId);
    throw new Error("Invalid withdrawal id");
  }

  const db = await getDb();
  const doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: new ObjectId(withdrawalId),
  });

  if (!doc) {
    withdrawalLog("approve:rejected-not-found", { withdrawalId }, logId);
    throw new Error("Withdrawal not found");
  }
  if (doc.status !== "pending") {
    withdrawalLog("approve:rejected-not-pending", { withdrawalId, status: doc.status }, logId);
    throw new Error("Withdrawal is no longer pending");
  }

  const userId = doc.userId.toHexString();
  const balance = await getRealBalance(userId);
  withdrawalLog(
    "approve:balance-check",
    { withdrawalId, userId, amountUsd: doc.amount, balance },
    logId,
  );

  if (doc.amount > balance) {
    withdrawalLog("approve:rejected-insufficient-balance", { balance, amountUsd: doc.amount }, logId);
    throw new Error("User no longer has sufficient balance to approve this withdrawal");
  }

  const userDoc = await db
    .collection<UserDoc>("users")
    .findOne({ _id: doc.userId }, { projection: { phone: 1, email: 1 } });

  withdrawalLog(
    "approve:user",
    {
      email: userDoc?.email ?? null,
      phone: userDoc?.phone ? maskPhone(userDoc.phone) : null,
    },
    logId,
  );

  const payoutKes = doc.amountKes ?? usdToKes(doc.amount, resolveKesPerUsd());

  await disburseWithdrawalViaMpesa(
    withdrawalId,
    userId,
    payoutKes,
    userDoc?.phone,
    logId,
  );

  const nextBalance = Math.round((balance - doc.amount) * 100) / 100;
  await setRealBalance(userId, nextBalance);

  const processedAt = Date.now();
  await updateWithdrawalTransactionStatus(userId, withdrawalId, "completed", processedAt);

  withdrawalLog(
    "approve:complete",
    { withdrawalId, userId, amountUsd: doc.amount, nextBalance, processedAt },
    logId,
  );

  const updated = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: doc._id,
  });

  return toRecord(updated ?? { ...doc, status: "approved", processedAt });
}

export async function rejectWithdrawalRequest(
  withdrawalId: string,
  reqId?: string,
): Promise<WithdrawalRecord> {
  const logId = reqId ?? withdrawalRequestId();
  withdrawalLog("reject:start", { withdrawalId }, logId);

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

  withdrawalLog("reject:complete", { withdrawalId, userId, processedAt }, logId);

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
