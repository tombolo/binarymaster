import { ObjectId } from "mongodb";

import { getDb } from "@/lib/db/mongodb";
import { kesToUsd } from "@/lib/mpesa/config";
import { addRealBalance } from "@/lib/account/real-balance";
import { lockWithdrawals } from "@/lib/account/withdrawal-lock";
import { queryStkPushStatus, parseMpesaResultCode } from "@/lib/mpesa/stk-query";
import { ensureTradingIndexes, saveTransaction } from "@/lib/trading/mongo-history";
import type { Transaction } from "@/lib/trade/portfolio";
import { maskPhone, mpesaLog, mpesaWarn, mpesaError } from "@/lib/mpesa/logger";

const COLLECTION = "mpesa_deposits";

export type MpesaDepositStatus = "pending" | "completed" | "failed";

export type MpesaDepositRecord = {
  id: string;
  userId: string;
  checkoutRequestId: string;
  merchantRequestId: string;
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

type MpesaDepositDocument = {
  _id: ObjectId;
  userId: ObjectId;
  checkoutRequestId: string;
  merchantRequestId: string;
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

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

function userIdHex(value: unknown): string {
  if (value instanceof ObjectId) return value.toHexString();
  if (typeof value === "string" && ObjectId.isValid(value)) return value;
  if (
    value &&
    typeof value === "object" &&
    typeof (value as { toHexString?: () => string }).toHexString === "function"
  ) {
    return (value as ObjectId).toHexString();
  }
  throw new Error("Deposit is missing a valid user id");
}

function parseMetadataNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toRecord(doc: MpesaDepositDocument): MpesaDepositRecord {
  return {
    id: doc._id.toHexString(),
    userId: userIdHex(doc.userId),
    checkoutRequestId: doc.checkoutRequestId,
    merchantRequestId: doc.merchantRequestId,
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
}

export async function ensureMpesaDepositIndexes() {
  const db = await getDb();
  await db
    .collection(COLLECTION)
    .createIndex({ checkoutRequestId: 1 }, { unique: true });
  await db.collection(COLLECTION).createIndex({ userId: 1, createdAt: -1 });
}

export async function createMpesaDeposit(input: {
  userId: string;
  checkoutRequestId: string;
  merchantRequestId: string;
  phone: string;
  amountKes: number;
  amountUsd: number;
}): Promise<MpesaDepositRecord> {
  await ensureMpesaDepositIndexes();
  const db = await getDb();
  const now = Date.now();
  const doc: MpesaDepositDocument = {
    _id: new ObjectId(),
    userId: parseUserId(input.userId),
    checkoutRequestId: input.checkoutRequestId,
    merchantRequestId: input.merchantRequestId,
    phone: input.phone,
    amountKes: input.amountKes,
    amountUsd: input.amountUsd,
    status: "pending",
    createdAt: now,
    completedAt: null,
  };

  await db.collection<MpesaDepositDocument>(COLLECTION).insertOne(doc);
  mpesaLog("deposit:created", {
    depositId: doc._id.toHexString(),
    userId: input.userId,
    checkoutRequestId: input.checkoutRequestId,
    phone: maskPhone(input.phone),
    amountKes: input.amountKes,
    amountUsd: input.amountUsd,
  });
  return toRecord(doc);
}

export async function getMpesaDepositByCheckoutId(
  checkoutRequestId: string,
): Promise<MpesaDepositRecord | null> {
  const db = await getDb();
  const doc = await db
    .collection<MpesaDepositDocument>(COLLECTION)
    .findOne({ checkoutRequestId });

  return doc ? toRecord(doc) : null;
}

export async function getMpesaDepositForUser(
  userId: string,
  checkoutRequestId: string,
): Promise<MpesaDepositRecord | null> {
  const db = await getDb();
  const doc = await db.collection<MpesaDepositDocument>(COLLECTION).findOne({
    checkoutRequestId,
    userId: parseUserId(userId),
  });

  return doc ? toRecord(doc) : null;
}

type StkCallbackBody = {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: {
        Item?: Array<{ Name?: string; Value?: string | number }>;
      };
    };
  };
};

function metadataAmount(
  items: Array<{ Name?: string; Value?: string | number }> | undefined,
): number | null {
  if (!items) return null;
  const amountItem = items.find((item) => item.Name === "Amount");
  return parseMetadataNumber(amountItem?.Value);
}

function metadataReceipt(
  items: Array<{ Name?: string; Value?: string | number }> | undefined,
): string | null {
  if (!items) return null;
  const receipt = items.find((item) => item.Name === "MpesaReceiptNumber");
  return receipt?.Value != null ? String(receipt.Value) : null;
}

type StkResultInput = {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  paidKes?: number | null;
  receipt?: string | null;
};

async function applyStkResult(input: StkResultInput): Promise<MpesaDepositRecord | null> {
  const db = await getDb();
  const doc = await db
    .collection<MpesaDepositDocument>(COLLECTION)
    .findOne({ checkoutRequestId: input.checkoutRequestId });

  if (!doc) {
    mpesaWarn("stk-result:unknown-checkout", { checkoutRequestId: input.checkoutRequestId });
    return null;
  }

  if (doc.status === "completed") {
    mpesaLog("stk-result:already-completed", { checkoutRequestId: input.checkoutRequestId });
    return toRecord(doc);
  }

  if (doc.status === "failed") {
    return toRecord(doc);
  }

  const now = Date.now();

  if (input.resultCode !== 0) {
    await db.collection<MpesaDepositDocument>(COLLECTION).updateOne(
      { _id: doc._id, status: "pending" },
      {
        $set: {
          status: "failed",
          resultCode: input.resultCode,
          resultDesc: input.resultDesc,
          completedAt: now,
        },
      },
    );
    mpesaLog("stk-result:payment-failed", {
      checkoutRequestId: input.checkoutRequestId,
      resultCode: input.resultCode,
      resultDesc: input.resultDesc,
    });
    return getMpesaDepositByCheckoutId(input.checkoutRequestId);
  }

  const paidKes = input.paidKes && input.paidKes > 0 ? input.paidKes : doc.amountKes;
  const kesPerUsd = Number(process.env.MPESA_KES_PER_USD ?? "130");
  const amountUsd = kesToUsd(paidKes, kesPerUsd);

  const updated = await db.collection<MpesaDepositDocument>(COLLECTION).updateOne(
    { _id: doc._id, status: "pending" },
    {
      $set: {
        status: "completed",
        amountKes: Math.round(paidKes),
        amountUsd,
        resultCode: 0,
        resultDesc: input.resultDesc,
        mpesaReceiptNumber: input.receipt ?? doc.mpesaReceiptNumber ?? null,
        completedAt: now,
      },
    },
  );

  if (updated.modifiedCount !== 1) {
    mpesaWarn("stk-result:update-skipped", {
      checkoutRequestId: input.checkoutRequestId,
      reason: "no pending document updated (race or duplicate)",
    });
    return getMpesaDepositByCheckoutId(input.checkoutRequestId);
  }

  const userId = userIdHex(doc.userId);
  mpesaLog("stk-result:payment-success", {
    checkoutRequestId: input.checkoutRequestId,
    userId,
    paidKes,
    amountUsd,
    receipt: input.receipt ?? null,
  });

  try {
    await addRealBalance(userId, amountUsd);
    await lockWithdrawals(userId, "mpesa_deposit");
    await ensureTradingIndexes();
    const tx: Transaction = {
      id: `mpesa-${input.checkoutRequestId}`,
      type: "deposit",
      amount: amountUsd,
      createdAt: now,
    };
    await saveTransaction(userId, tx);
  } catch (error) {
    mpesaError("stk-result:credit-failed", error, {
      checkoutRequestId: input.checkoutRequestId,
      userId,
      amountUsd,
    });
  }

  return getMpesaDepositByCheckoutId(input.checkoutRequestId);
}

/** Process Safaricom STK callback; credits balance once on success. */
export async function processMpesaStkCallback(payload: StkCallbackBody): Promise<void> {
  const callback = payload.Body?.stkCallback;
  if (!callback?.CheckoutRequestID) {
    mpesaWarn("callback:missing-checkout-id", {
      hasBody: Boolean(payload.Body),
      hasStkCallback: Boolean(payload.Body?.stkCallback),
    });
    return;
  }

  const checkoutRequestId = callback.CheckoutRequestID;
  const resultCode = parseMpesaResultCode(callback.ResultCode) ?? -1;
  const resultDesc = callback.ResultDesc ?? "Unknown result";

  mpesaLog("callback:processing", {
    checkoutRequestId,
    merchantRequestId: callback.MerchantRequestID ?? null,
    resultCode,
    resultDesc,
  });

  await applyStkResult({
    checkoutRequestId,
    resultCode,
    resultDesc,
    paidKes: metadataAmount(callback.CallbackMetadata?.Item),
    receipt: metadataReceipt(callback.CallbackMetadata?.Item),
  });
}

/** If Safaricom's callback is delayed, confirm the payment with Daraja STK Query. */
export async function reconcilePendingDeposit(
  checkoutRequestId: string,
  reqId?: string,
): Promise<MpesaDepositRecord | null> {
  const deposit = await getMpesaDepositByCheckoutId(checkoutRequestId);
  if (!deposit) return null;
  if (deposit.status !== "pending") return deposit;
  if (Date.now() - deposit.createdAt < 1_000) return deposit;

  try {
    const query = await queryStkPushStatus(checkoutRequestId, reqId);
    if (query.inProgress || query.resultCode == null) {
      return deposit;
    }
    return (
      (await applyStkResult({
        checkoutRequestId,
        resultCode: query.resultCode,
        resultDesc: query.resultDesc,
      })) ?? deposit
    );
  } catch (error) {
    mpesaError("stk-reconcile:failed", error, { checkoutRequestId }, reqId);
    return deposit;
  }
}

let lastBulkReconcileAt = 0;

export async function reconcileRecentPendingDeposits(): Promise<void> {
  const now = Date.now();
  if (now - lastBulkReconcileAt < 4_000) return;
  lastBulkReconcileAt = now;

  const db = await getDb();
  const pending = await db
    .collection<MpesaDepositDocument>(COLLECTION)
    .find({
      status: "pending",
      createdAt: { $lte: now - 1_000, $gte: now - 2 * 60 * 60 * 1000 },
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  if (pending.length === 0) return;

  mpesaLog("stk-reconcile:bulk-start", { count: pending.length });
  await Promise.all(
    pending.map((doc) =>
      reconcilePendingDeposit(doc.checkoutRequestId).catch((error) => {
        mpesaError("stk-reconcile:bulk-item-failed", error, {
          checkoutRequestId: doc.checkoutRequestId,
        });
      }),
    ),
  );
}
