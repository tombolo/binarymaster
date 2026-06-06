import { ObjectId } from "mongodb";

import { DEMO_STARTING_BALANCE, REAL_STARTING_BALANCE } from "@/lib/account/constants";
import { getDb, isMongoConfigured } from "@/lib/db/mongodb";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/types";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";

const USERS_COLLECTION = "users";

type UserDocument = {
  _id?: ObjectId;
  email: string;
  name: string;
  phone?: string;
  passwordHash: string;
  demoBalance?: number;
  realBalance?: number;
  createdAt: Date;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toSessionUser(doc: UserDocument): SessionUser {
  return {
    id: doc._id!.toString(),
    email: doc.email,
    name: doc.name,
  };
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    email: normalizeEmail(email),
  });
}

export async function authenticateMongoUser(
  email: string,
  password: string,
): Promise<SessionUser | null> {
  if (!isMongoConfigured()) return null;

  const doc = await findUserByEmail(email);
  if (!doc || !verifyPassword(password, doc.passwordHash)) {
    return null;
  }

  return toSessionUser(doc);
}

export async function createMongoUser(input: {
  name: string;
  email: string;
  password: string;
  phone: string;
}): Promise<SessionUser> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const password = input.password;
  const phone = normalizeMpesaPhone(input.phone);

  if (!name) {
    throw new Error("Name is required");
  }
  if (!email || !email.includes("@")) {
    throw new Error("A valid email is required");
  }
  if (!phone) {
    throw new Error("Enter a valid M-Pesa phone number (e.g. 0712345678)");
  }
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    throw new Error("An account with this email already exists");
  }

  const db = await getDb();
  const result = await db.collection<UserDocument>(USERS_COLLECTION).insertOne({
    email,
    name,
    phone,
    passwordHash: hashPassword(password),
    demoBalance: DEMO_STARTING_BALANCE,
    realBalance: REAL_STARTING_BALANCE,
    createdAt: new Date(),
  });

  return {
    id: result.insertedId.toString(),
    email,
    name,
  };
}

export async function ensureUserIndexes() {
  const db = await getDb();
  await db.collection(USERS_COLLECTION).createIndex({ email: 1 }, { unique: true });

  const { ensureTradingIndexes } = await import("@/lib/trading/mongo-history");
  await ensureTradingIndexes();
}
