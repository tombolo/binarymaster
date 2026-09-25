import { ObjectId } from "mongodb";

import { minWithdrawalKes, minWithdrawalLabel } from "@/lib/account/constants";
import { addRealBalance, deductRealBalance, getRealBalance } from "@/lib/account/real-balance";
import { assertWithdrawalsAllowed } from "@/lib/account/withdrawal-lock";
import { BRAND_NAME } from "@/lib/brand";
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
  /** Human-readable reason for pending / rejected / payout outcome */
  statusReason?: string | null;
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
  await assertWithdrawalsAllowed(userId);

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
      "M-Pesa payouts are not configured. Set MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL, and enable B2C on your Daraja till/paybill.",
    );
  }

  if (!userDoc?.phone) {
    withdrawalLog("create:rejected-no-phone", { userId }, logId);
    throw new Error("Add an M-Pesa phone number to your account before withdrawing.");
  }

  const normalizedPhone = normalizeMpesaPhone(userDoc.phone);
  if (!normalizedPhone) {
    withdrawalLog("create:rejected-invalid-phone", { phone: maskPhone(userDoc.phone) }, logId);
    throw new Error("Your account phone number is not a valid M-Pesa number.");
  }

  const now = Date.now();
  const doc: WithdrawalDocument = {
    _id: new ObjectId(),
    userId: _id,
    amount: amountUsd,
    amountKes: normalizedKes,
    status: "pending",
    statusReason: "Sending to M-Pesa.",
    createdAt: now,
    processedAt: null,
    mpesaPhone: normalizedPhone,
  };

  await db.collection<WithdrawalDocument>(COLLECTION).insertOne(doc);

  let balanceAfter: number;
  try {
    withdrawalLog("create:deduct-balance", { userId, amountUsd, balanceBefore }, logId);
    balanceAfter = await deductRealBalance(userId, amountUsd);
    withdrawalLog(
      "create:deduct-balance-ok",
      { userId, amountUsd, balanceBefore, balanceAfter },
      logId,
    );
  } catch (error) {
    withdrawalError("create:deduct-balance-failed", error, { userId, amountUsd }, logId);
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

  withdrawalLog(
    "create:disburse",
    { withdrawalId: doc._id.toHexString(), userId, amountUsd, amountKes: normalizedKes },
    logId,
  );

  const payout = await approveWithdrawalRequest(doc._id.toHexString(), logId);

  return {
    request: payout.request,
    transaction: { ...transaction, status: "completed" },
    message: `KSh ${normalizedKes.toLocaleString()} is on the way to your M-Pesa number.`,
    balance: balanceAfter,
  };
}

export async function approveWithdrawalRequest(
  withdrawalId: string,
  reqId?: string,
): Promise<{
  request: WithdrawalRecord;
  message: string;
  debug: {
    reqId: string;
    amountKes: number;
    phoneMasked: string;
    conversationId: string | null;
    originatorConversationId: string | null;
    responseDescription: string | null;
    resultUrl: string;
    queueTimeoutUrl: string;
    b2cShortCode: string;
    initiatorName: string;
    note: string;
  };
}> {
  const logId = reqId ?? withdrawalRequestId();

  if (!ObjectId.isValid(withdrawalId)) {
    throw new Error("Invalid withdrawal id");
  }

  const db = await getDb();
  const doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: new ObjectId(withdrawalId),
    status: "pending",
  });

  if (!doc) {
    console.warn("[admin-approve] withdrawal missing or not pending", { reqId: logId, withdrawalId });
    throw new Error("Withdrawal not found or already processed");
  }

  const userId = doc.userId.toHexString();
  const amountKes = doc.amountKes ?? Math.round(doc.amount * resolveKesPerUsd());

  const userDoc = await db
    .collection<UserDoc>("users")
    .findOne({ _id: doc.userId }, { projection: { phone: 1 } });

  const phone = doc.mpesaPhone ?? userDoc?.phone;
  if (!phone) {
    console.warn("[admin-approve] no phone on file", { reqId: logId, withdrawalId, userId });
    throw new Error("User has no M-Pesa phone number on file");
  }

  console.log("[admin-approve] loaded pending withdrawal", {
    reqId: logId,
    withdrawalId,
    userId,
    amountUsd: doc.amount,
    amountKes,
    phoneMasked: maskPhone(phone),
    status: doc.status,
  });

  withdrawalLog("approve:start", { withdrawalId, userId, amountKes }, logId);

  try {
    const payout = await disburseWithdrawalViaMpesa(withdrawalId, userId, amountKes, phone, logId);
    const b2c = getMpesaB2cConfig();

    const processedAt = Date.now();
    await updateWithdrawalTransactionStatus(
      userId,
      withdrawalId,
      "completed",
      processedAt,
      "Sent to M-Pesa. Awaiting Safaricom confirmation.",
    );

    const debug = {
      reqId: logId,
      amountKes,
      phoneMasked: maskPhone(payout.phone),
      conversationId: payout.conversationId,
      originatorConversationId: payout.originatorConversationId,
      responseDescription: payout.responseDescription,
      resultUrl: b2c.resultUrl,
      queueTimeoutUrl: b2c.queueTimeoutUrl,
      b2cShortCode: b2c.shortCode,
      initiatorName: b2c.initiatorName,
      note:
        "Daraja accepted the B2C request (queued). Money only lands after ResultURL callback with ResultCode 0. Check server logs for [admin-approve] and [b2c-callback].",
    };

    console.log("[admin-approve] B2C accepted by Daraja — waiting for ResultURL callback", debug);

    withdrawalLog("approve:complete", { withdrawalId, userId, processedAt, ...debug }, logId);

    return {
      request: toRecord({ ...doc, status: "approved", processedAt }),
      message: `KSh ${amountKes.toLocaleString()} queued to M-Pesa. Final confirmation arrives via callback.`,
      debug,
    };
  } catch (error) {
    const refundedBalance = await addRealBalance(userId, doc.amount);
    const processedAt = Date.now();
    const technical = error instanceof Error ? error.message : "Unable to send M-Pesa payout";
    const friendly = withdrawalFailureMessage(technical);
    await updateWithdrawalTransactionStatus(
      userId,
      withdrawalId,
      "rejected",
      processedAt,
      `Payout failed: ${friendly}`,
    );
    await db.collection(COLLECTION).updateOne(
      { _id: doc._id },
      { $set: { mpesaResultDesc: technical } },
    );

    console.error("[admin-approve] B2C request failed — balance refunded", {
      reqId: logId,
      withdrawalId,
      userId,
      amountUsd: doc.amount,
      refundedBalance,
      error: technical,
    });

    withdrawalError(
      "approve:disburse-failed-refunded",
      error,
      { withdrawalId, userId, amountUsd: doc.amount, refundedBalance },
      logId,
    );

    throw new Error(friendly);
  }
}

export async function rejectWithdrawalRequest(
  withdrawalId: string,
  reason?: string,
  reqId?: string,
): Promise<{ request: WithdrawalRecord; message: string }> {
  const logId = reqId ?? withdrawalRequestId();

  if (!ObjectId.isValid(withdrawalId)) {
    throw new Error("Invalid withdrawal id");
  }

  const trimmedReason = reason?.trim() ?? "";
  if (!trimmedReason) {
    throw new Error("A rejection reason is required");
  }
  if (trimmedReason.length > 500) {
    throw new Error("Rejection reason must be 500 characters or less");
  }

  const db = await getDb();
  const doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
    _id: new ObjectId(withdrawalId),
    status: "pending",
  });

  if (!doc) {
    throw new Error("Withdrawal not found or already processed");
  }

  const userId = doc.userId.toHexString();
  const processedAt = Date.now();
  const statusReason = `Rejected by admin: ${trimmedReason}`;

  await addRealBalance(userId, doc.amount);
  await updateWithdrawalTransactionStatus(
    userId,
    withdrawalId,
    "rejected",
    processedAt,
    statusReason,
  );

  withdrawalLog(
    "reject:complete",
    { withdrawalId, userId, amountUsd: doc.amount, processedAt, statusReason },
    logId,
  );

  return {
    request: toRecord({ ...doc, status: "rejected", processedAt, statusReason }),
    message: "Withdrawal rejected and balance restored.",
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

  console.log("[admin-approve] disburse:start", {
    reqId,
    withdrawalId,
    userId,
    amountKes: normalizedKes,
    phoneMasked: phone ? maskPhone(phone) : null,
    b2cConfigured: isMpesaB2cConfigured(),
  });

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

  console.log("[admin-approve] calling Daraja B2C", {
    reqId,
    withdrawalId,
    amountKes: normalizedKes,
    phoneMasked: maskPhone(normalizedPhone),
    partyA: b2c.shortCode,
    initiatorName: b2c.initiatorName,
    resultUrl: b2c.resultUrl,
    queueTimeoutUrl: b2c.queueTimeoutUrl,
    commandId: b2c.commandId,
  });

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
      remarks: `${BRAND_NAME} withdrawal ${withdrawalId.slice(-8)}`,
      reqId,
    });

    console.log("[admin-approve] Daraja B2C immediate response OK", {
      reqId,
      withdrawalId,
      conversationId: payout.conversationId,
      originatorConversationId: payout.originatorConversationId,
      responseDescription: payout.responseDescription,
      amountKes: payout.amountKes,
      phoneMasked: maskPhone(payout.phone),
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
    console.error("[admin-approve] Daraja B2C immediate request FAILED", {
      reqId,
      withdrawalId,
      amountKes: normalizedKes,
      error: error instanceof Error ? error.message : String(error),
    });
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
  if (!result) {
    console.warn("[b2c-callback] payload missing Result object", {
      keys: payload && typeof payload === "object" ? Object.keys(payload as object) : [],
      preview: JSON.stringify(payload).slice(0, 500),
    });
    return;
  }

  const resultParams = (
    result as {
      ResultParameters?: { ResultParameter?: Array<{ Key?: string; Value?: unknown }> };
    }
  ).ResultParameters?.ResultParameter;

  withdrawalLog("b2c-callback:received", {
    timedOut: Boolean(options?.timedOut),
    resultCode: result.ResultCode ?? null,
    resultDesc: result.ResultDesc ?? null,
    originatorConversationId: result.OriginatorConversationID ?? null,
    conversationId: result.ConversationID ?? null,
    transactionId: result.TransactionID ?? null,
    payloadKeys: Object.keys((payload as object) ?? {}),
  });

  console.log("[b2c-callback] ▶ Safaricom ResultURL hit", {
    timedOut: Boolean(options?.timedOut),
    resultCode: result.ResultCode ?? null,
    resultDesc: result.ResultDesc ?? null,
    originatorConversationId: result.OriginatorConversationID ?? null,
    conversationId: result.ConversationID ?? null,
    transactionId: result.TransactionID ?? null,
    resultParams: resultParams ?? null,
  });

  const filter: Record<string, unknown> = {};
  if (result.OriginatorConversationID) {
    filter.mpesaOriginatorConversationId = result.OriginatorConversationID;
  } else if (result.ConversationID) {
    filter.mpesaConversationId = result.ConversationID;
  } else {
    console.warn("[b2c-callback] missing conversation ids — cannot match withdrawal");
    return;
  }

  const db = await getDb();
  let doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne(filter);

  // Fallback: match by the other id if primary filter missed
  if (!doc && result.ConversationID && filter.mpesaOriginatorConversationId) {
    doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
      mpesaConversationId: result.ConversationID,
    });
  }
  if (!doc && result.OriginatorConversationID && filter.mpesaConversationId) {
    doc = await db.collection<WithdrawalDocument>(COLLECTION).findOne({
      mpesaOriginatorConversationId: result.OriginatorConversationID,
    });
  }

  if (!doc) {
    console.warn("[b2c-callback] no withdrawal matched — storing orphan callback", {
      filter,
      resultCode: result.ResultCode ?? null,
      resultDesc: result.ResultDesc ?? null,
    });
    await db.collection("mpesa_b2c_callbacks").insertOne({
      receivedAt: Date.now(),
      timedOut: Boolean(options?.timedOut),
      resultCode: result.ResultCode ?? null,
      resultDesc: result.ResultDesc ?? null,
      originatorConversationId: result.OriginatorConversationID ?? null,
      conversationId: result.ConversationID ?? null,
      transactionId: result.TransactionID ?? null,
      resultParams: resultParams ?? null,
      raw: payload,
    });
    withdrawalLog("b2c-callback:unknown-withdrawal", { filter });
    return;
  }

  const withdrawalId = doc._id.toHexString();
  const userId = doc.userId.toHexString();
  const resultCode = result.ResultCode ?? null;

  console.log("[b2c-callback] matched withdrawal", {
    withdrawalId,
    userId,
    currentStatus: doc.status,
    amountUsd: doc.amount,
    amountKes: doc.amountKes ?? null,
    phoneMasked: doc.mpesaPhone ? maskPhone(doc.mpesaPhone) : null,
    resultCode,
  });

  // Idempotent: already settled a successful payout
  if (doc.mpesaResultCode === 0 && doc.status === "approved") {
    console.log("[b2c-callback] already success — ignoring duplicate", { withdrawalId });
    withdrawalLog("b2c-callback:already-success", { withdrawalId });
    return;
  }
  // Already refunded after a failed payout
  if (doc.status === "rejected" && doc.mpesaResultCode != null && doc.mpesaResultCode !== 0) {
    console.log("[b2c-callback] already failed/refunded — ignoring duplicate", {
      withdrawalId,
      previousCode: doc.mpesaResultCode,
    });
    withdrawalLog("b2c-callback:already-failed", { withdrawalId, resultCode: doc.mpesaResultCode });
    return;
  }

  await db.collection(COLLECTION).updateOne(
    { _id: doc._id },
    {
      $set: {
        mpesaResultCode: resultCode,
        mpesaResultDesc: result.ResultDesc ?? null,
        mpesaTransactionId: result.TransactionID ?? null,
        ...(result.ConversationID ? { mpesaConversationId: result.ConversationID } : {}),
      },
    },
  );

  withdrawalLog("b2c-callback:stored", { withdrawalId, filter, resultCode });

  if (resultCode === 0) {
    const processedAt = Date.now();
    const successReason =
      result.ResultDesc?.trim() ||
      "M-Pesa payout completed successfully.";
    if (doc.status !== "approved") {
      await updateWithdrawalTransactionStatus(
        userId,
        withdrawalId,
        "completed",
        processedAt,
        successReason,
      );
    } else {
      await db.collection(COLLECTION).updateOne(
        { _id: doc._id },
        { $set: { statusReason: successReason, processedAt } },
      );
    }
    console.log("[b2c-callback] ✅ PAYOUT SUCCESS — money should be on phone", {
      withdrawalId,
      transactionId: result.TransactionID ?? null,
      resultDesc: result.ResultDesc ?? null,
    });
    withdrawalLog("b2c-callback:payout-success", {
      withdrawalId,
      transactionId: result.TransactionID ?? null,
    });
    return;
  }

  if (resultCode == null) {
    console.warn("[b2c-callback] no ResultCode", {
      withdrawalId,
      timedOut: Boolean(options?.timedOut),
    });
    withdrawalLog("b2c-callback:no-result-code", { withdrawalId, timedOut: Boolean(options?.timedOut) });
    return;
  }

  // Async B2C failure (e.g. 2001 invalid initiator / "Wrong PIN") — refund deducted balance.
  if (doc.status === "approved" || doc.status === "pending") {
    const refundedBalance = await addRealBalance(userId, doc.amount);
    const processedAt = Date.now();
    const failReason =
      result.ResultDesc?.trim() ||
      `M-Pesa payout failed (code ${resultCode}).`;
    await updateWithdrawalTransactionStatus(
      userId,
      withdrawalId,
      "rejected",
      processedAt,
      `Payout failed: ${failReason}`,
    );
    console.error("[b2c-callback] ❌ PAYOUT FAILED — balance refunded", {
      withdrawalId,
      resultCode,
      resultDesc: result.ResultDesc ?? null,
      amountUsd: doc.amount,
      refundedBalance,
    });
    withdrawalLog("b2c-callback:payout-failed-refunded", {
      withdrawalId,
      resultCode,
      resultDesc: result.ResultDesc ?? null,
      amountUsd: doc.amount,
      refundedBalance,
    });
  }
}

async function updateWithdrawalTransactionStatus(
  userId: string,
  withdrawalId: string,
  status: TransactionStatus,
  processedAt: number,
  statusReason?: string,
) {
  const db = await getDb();
  const _id = parseUserId(userId);
  const withdrawalStatus = status === "completed" ? "approved" : "rejected";

  withdrawalLog("status:update", {
    withdrawalId,
    userId,
    transactionStatus: status,
    withdrawalStatus,
    processedAt,
    statusReason: statusReason ?? null,
  });

  const withdrawalResult = await db.collection(COLLECTION).updateOne(
    { _id: new ObjectId(withdrawalId), userId: _id },
    {
      $set: {
        status: withdrawalStatus,
        processedAt,
        ...(statusReason ? { statusReason } : {}),
      },
    },
  );

  const txResult = await db.collection("transactions").updateOne(
    { userId: _id, id: withdrawalId },
    { $set: { status, processedAt } },
  );

  withdrawalLog("status:update-result", {
    withdrawalId,
    withdrawalMatched: withdrawalResult.matchedCount,
    withdrawalModified: withdrawalResult.modifiedCount,
    transactionMatched: txResult.matchedCount,
    transactionModified: txResult.modifiedCount,
  });
}

