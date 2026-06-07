import { ObjectId } from "mongodb";

import { REAL_STARTING_BALANCE } from "@/lib/account/constants";
import { getDb } from "@/lib/db/mongodb";

const USERS_COLLECTION = "users";

type UserBalanceDocument = {
  _id?: ObjectId;
  realBalance?: number;
};

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

export async function getRealBalance(userId: string): Promise<number> {
  const db = await getDb();
  const _id = parseUserId(userId);
  const doc = await db
    .collection<UserBalanceDocument>(USERS_COLLECTION)
    .findOne({ _id }, { projection: { realBalance: 1 } });

  if (!doc) {
    throw new Error("User not found");
  }

  if (typeof doc.realBalance === "number" && Number.isFinite(doc.realBalance)) {
    return Math.max(0, doc.realBalance);
  }

  await db
    .collection(USERS_COLLECTION)
    .updateOne({ _id }, { $set: { realBalance: REAL_STARTING_BALANCE } });

  return REAL_STARTING_BALANCE;
}

export async function setRealBalance(userId: string, balance: number): Promise<number> {
  const normalized = Math.max(0, Math.round(balance * 100) / 100);
  const db = await getDb();
  const result = await db
    .collection(USERS_COLLECTION)
    .updateOne({ _id: parseUserId(userId) }, { $set: { realBalance: normalized } });

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }

  return normalized;
}

/** Deduct funds (e.g. when a withdrawal is submitted). */
export async function deductRealBalance(userId: string, amount: number): Promise<number> {
  const delta = Math.round(amount * 100) / 100;
  if (delta <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  const existing = await getRealBalance(userId);
  if (delta > existing) {
    throw new Error("Insufficient real balance");
  }

  const next = Math.round((existing - delta) * 100) / 100;
  const db = await getDb();
  const result = await db
    .collection(USERS_COLLECTION)
    .updateOne({ _id: parseUserId(userId) }, { $set: { realBalance: next } });

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }

  return next;
}

/** Atomically add funds (e.g. after M-Pesa confirmation). */
export async function addRealBalance(userId: string, amount: number): Promise<number> {
  const delta = Math.round(amount * 100) / 100;
  if (delta <= 0) {
    throw new Error("Deposit amount must be greater than zero");
  }

  const db = await getDb();
  const _id = parseUserId(userId);
  const existing = await getRealBalance(userId);

  const next = Math.round((existing + delta) * 100) / 100;
  await db.collection(USERS_COLLECTION).updateOne({ _id }, { $set: { realBalance: next } });

  return next;
}
