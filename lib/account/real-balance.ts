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
