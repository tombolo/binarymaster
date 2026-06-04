import { ObjectId } from "mongodb";

import { DEMO_STARTING_BALANCE } from "@/lib/account/constants";
import { getDb } from "@/lib/db/mongodb";

const USERS_COLLECTION = "users";

type UserBalanceDocument = {
  _id?: ObjectId;
  demoBalance?: number;
};

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

export async function getDemoBalance(userId: string): Promise<number> {
  const db = await getDb();
  const _id = parseUserId(userId);
  const doc = await db
    .collection<UserBalanceDocument>(USERS_COLLECTION)
    .findOne({ _id }, { projection: { demoBalance: 1 } });

  if (!doc) {
    throw new Error("User not found");
  }

  if (typeof doc.demoBalance === "number" && Number.isFinite(doc.demoBalance)) {
    return Math.max(0, doc.demoBalance);
  }

  await db
    .collection(USERS_COLLECTION)
    .updateOne({ _id }, { $set: { demoBalance: DEMO_STARTING_BALANCE } });

  return DEMO_STARTING_BALANCE;
}

export async function setDemoBalance(userId: string, balance: number): Promise<number> {
  const normalized = Math.max(0, Math.round(balance * 100) / 100);
  const db = await getDb();
  const result = await db
    .collection(USERS_COLLECTION)
    .updateOne({ _id: parseUserId(userId) }, { $set: { demoBalance: normalized } });

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }

  return normalized;
}

export async function resetDemoBalance(userId: string): Promise<number> {
  return setDemoBalance(userId, DEMO_STARTING_BALANCE);
}
