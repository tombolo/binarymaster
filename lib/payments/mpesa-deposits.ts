import { ObjectId } from "mongodb";

import { getDb } from "@/lib/db/mongodb";
import { kesToUsd } from "@/lib/mpesa/config";
import { addRealBalance } from "@/lib/account/real-balance";
import { ensureTradingIndexes, saveTransaction } from "@/lib/trading/mongo-history";
import type { Transaction } from "@/lib/dashboard/portfolio";
import { maskPhone, mpesaLog, mpesaWarn } from "@/lib/mpesa/logger";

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

function toRecord(doc: MpesaDepositDocument): MpesaDepositRecord {
  return {
    id: doc._id.toHexString(),
    userId: doc.userId.toHexString(),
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
  if (!amountItem || typeof amountItem.Value !== "number") return null;
  return amountItem.Value;
}

function metadataReceipt(
  items: Array<{ Name?: string; Value?: string | number }> | undefined,
): string | null {
  if (!items) return null;
  const receipt = items.find((item) => item.Name === "MpesaReceiptNumber");
  return receipt?.Value != null ? String(receipt.Value) : null;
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
  mpesaLog("callback:processing", {
    checkoutRequestId,
    merchantRequestId: callback.MerchantRequestID ?? null,
    resultCode: callback.ResultCode ?? null,
    resultDesc: callback.ResultDesc ?? null,
  });
  const db = await getDb();
  const doc = await db
    .collection<MpesaDepositDocument>(COLLECTION)
    .findOne({ checkoutRequestId });

  if (!doc) {
    mpesaWarn("callback:unknown-checkout", { checkoutRequestId });
    return;
  }

  if (doc.status === "completed") {
    mpesaLog("callback:already-completed", { checkoutRequestId });
    return;
  }

  const resultCode = callback.ResultCode ?? -1;
  const resultDesc = callback.ResultDesc ?? "Unknown result";
  const now = Date.now();

  if (resultCode !== 0) {
    mpesaLog("callback:payment-failed", {
      checkoutRequestId,
      resultCode,
      resultDesc,
      userId: doc.userId.toHexString(),
    });
    await db.collection<MpesaDepositDocument>(COLLECTION).updateOne(
      { _id: doc._id, status: "pending" },
      {
        $set: {
          status: "failed",
          resultCode,
          resultDesc,
          completedAt: now,
        },
      },
    );
    return;
  }

  const paidKes =
    metadataAmount(callback.CallbackMetadata?.Item) ?? doc.amountKes;
  const receipt = metadataReceipt(callback.CallbackMetadata?.Item);
  const kesPerUsd = Number(process.env.MPESA_KES_PER_USD ?? "130");
  const amountUsd = kesToUsd(paidKes, kesPerUsd);

  const updated = await db.collection<MpesaDepositDocument>(COLLECTION).findOneAndUpdate(
    { _id: doc._id, status: "pending" },
    {
      $set: {
        status: "completed",
        amountKes: Math.round(paidKes),
        amountUsd,
        resultCode: 0,
        resultDesc,
        mpesaReceiptNumber: receipt,
        completedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    mpesaWarn("callback:update-skipped", {
      checkoutRequestId,
      reason: "no pending document updated (race or duplicate)",
    });
    return;
  }

  const userId = doc.userId.toHexString();
  mpesaLog("callback:payment-success", {
    checkoutRequestId,
    userId,
    paidKes,
    amountUsd,
    receipt,
  });
  await addRealBalance(userId, amountUsd);
  await ensureTradingIndexes();

  const tx: Transaction = {
    id: `mpesa-${checkoutRequestId}`,
    type: "deposit",
    amount: amountUsd,
    createdAt: now,
  };
  await saveTransaction(userId, tx);
}
