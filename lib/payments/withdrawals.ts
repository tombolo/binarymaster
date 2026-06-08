import { ObjectId } from "mongodb";

import { minWithdrawalKes, minWithdrawalLabel } from "@/lib/account/constants";
import { addRealBalance, deductRealBalance, getRealBalance } from "@/lib/account/real-balance";
import { getDb } from "@/lib/db/mongodb";
import { initiateB2cPayout } from "@/lib/mpesa/b2c";
import { getMpesaB2cConfig, isMpesaB2cConfigured, kesToUsd, resolveKesPerUsd } from "@/lib/mpesa/config";
import { maskPhone } from "@/lib/mpesa/logger";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import {
  withdrawalError,
  withdrawalLog,
  withdrawalRequestId,
} from "@/lib/payments/withdrawal-logger";
import { withdrawalFailureMessage } from "@/lib/mpesa/user-messages";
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

export async function createWithdrawalRequest(
  userId: string,
  amountKes: number,
  reqId?: string,
): Promise<{
  request: WithdrawalRecord;
  transaction: Transaction;
  message: string;
  balance: number;
}> {
  const logId = reqId ?? withdrawalRequestId();
  const normalizedKes = Math.round(amountKes);

  withdrawalLog(
    "create:start",
    { userId, amountKes: normalizedKes, b2cConfigured: isMpesaB2cConfigured() },
    logId,
  );

  await ensureWithdrawalIndexes();

  const kesPerUsd = resolveKesPerUsd();
  const minKes = minWithdrawalKes(kesPerUsd);
  if (normalizedKes < minKes) {
    withdrawalLog("create:rejected-minimum", { normalizedKes, minKes, kesPerUsd }, logId);
    throw new Error(`Minimum withdrawal is ${minWithdrawalLabel(kesPerUsd)}`);
  }

  const amountUsd = kesToUsd(normalizedKes, kesPerUsd);
  if (amountUsd <= 0) {
    withdrawalLog("create:rejected-zero", { normalizedKes, amountUsd }, logId);
    throw new Error("Amount must be greater than zero");
  }

  const balanceBefore = await getRealBalance(userId);

  withdrawalLog(
    "create:balance-check",
    {
      balance: balanceBefore,
      requestedUsd: amountUsd,
      requestedKes: normalizedKes,
    },
    logId,
  );

  if (amountUsd > balanceBefore) {
    withdrawalLog(
      "create:rejected-insufficient",
      { balance: balanceBefore, requestedUsd: amountUsd, requestedKes: normalizedKes },
      logId,
    );
    throw new Error("Insufficient real balance");
  }

  const db = await getDb();
  const _id = parseUserId(userId);
  const userDoc = await db
    .collection<UserDoc>("users")
    .findOne({ _id }, { projection: { email: 1, phone: 1 } });

  withdrawalLog(
    "create:user",
    {
      email: userDoc?.email ?? null,
      phone: userDoc?.phone ? maskPhone(userDoc.phone) : null,
    },
    logId,
  );

  if (!isMpesaB2cConfigured()) {
    withdrawalLog("create:rejected-b2c-not-configured", {}, logId);
    throw new Error(
      "M-Pesa payouts are not configured. Set MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL.",
    );
  }

  if (!userDoc?.phone) {
    withdrawalLog("create:rejected-no-phone", { userId }, logId);
    throw new Error("Add an M-Pesa phone number to your account before withdrawing.");
  }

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

  let balanceAfter: number;
  try {
    balanceAfter = await deductRealBalance(userId, amountUsd);
  } catch (error) {
    await db.collection<WithdrawalDocument>(COLLECTION).deleteOne({ _id: doc._id });
    throw error;
  }

  withdrawalLog(
    "create:inserted",
    {
      withdrawalId: doc._id.toHexString(),
      amountUsd,
      amountKes: normalizedKes,
      balanceBefore,
      balanceAfter,
    },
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

  const withdrawalId = doc._id.toHexString();

  try {
    withdrawalLog("create:disburse", { withdrawalId }, logId);
    await disburseWithdrawalViaMpesa(
      withdrawalId,
      userId,
      normalizedKes,
      userDoc.phone,
      logId,
    );

    const processedAt = Date.now();
    await updateWithdrawalTransactionStatus(userId, withdrawalId, "completed", processedAt);

    withdrawalLog(
      "create:complete",
      { withdrawalId, userId, amountUsd, amountKes: normalizedKes, processedAt },
      logId,
    );

    const approved = toRecord({
      ...doc,
      status: "approved",
      processedAt,
    });

    return {
      request: approved,
      transaction: {
        ...transaction,
        status: "completed",
        processedAt,
      },
      message: `KSh ${normalizedKes.toLocaleString()} has been sent to your M-Pesa number.`,
      balance: balanceAfter,
    };
  } catch (error) {
    const refundedBalance = await addRealBalance(userId, amountUsd);
    const processedAt = Date.now();
    await updateWithdrawalTransactionStatus(userId, withdrawalId, "rejected", processedAt);

    withdrawalError(
      "create:disburse-failed-refunded",
      error,
      { withdrawalId, userId, amountUsd, refundedBalance },
      logId,
    );

    const technical = error instanceof Error ? error.message : "Unable to send M-Pesa payout";
    const friendly = withdrawalFailureMessage(technical);
    throw new Error(`${friendly} Your balance has been restored.`);
  }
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

