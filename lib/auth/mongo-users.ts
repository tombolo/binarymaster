import { ObjectId } from "mongodb";

import { DEMO_STARTING_BALANCE, REAL_STARTING_BALANCE } from "@/lib/account/constants";
import { getAdminEmail } from "@/lib/auth/admin-config";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { LEGACY_ALWAYS_WIN_EMAILS } from "@/lib/auth/privileged-users";
import type { SessionUser } from "@/lib/auth/types";
import { getDb, isMongoConfigured } from "@/lib/db/mongodb";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";

const USERS_COLLECTION = "users";

export type UserDocument = {
  _id?: ObjectId;
  email: string;
  name: string;
  phone?: string;
  passwordHash: string;
  demoBalance?: number;
  realBalance?: number;
  /** Dashboard access — set from admin users panel (or ADMIN_EMAIL bootstrap). */
  isAdmin?: boolean;
  /** Skips house win-cap; trades resolve as wins. */
  alwaysWin?: boolean;
  createdAt: Date;
};

export type UserFlags = {
  isAdmin: boolean;
  alwaysWin: boolean;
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

function isBootstrapAdminEmail(email: string) {
  const bootstrap = getAdminEmail();
  return Boolean(bootstrap && normalizeEmail(email) === bootstrap);
}

/** Promote ADMIN_EMAIL user if present. Safe to call on every login/signup. */
export async function ensureBootstrapAdmin(email?: string) {
  const bootstrapEmail = getAdminEmail();
  if (!bootstrapEmail) return;
  if (email && normalizeEmail(email) !== bootstrapEmail) return;

  const db = await getDb();
  await db.collection<UserDocument>(USERS_COLLECTION).updateOne(
    { email: bootstrapEmail, isAdmin: { $ne: true } },
    { $set: { isAdmin: true } },
  );
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    email: normalizeEmail(email),
  });
}

export async function findUserById(userId: string) {
  if (!ObjectId.isValid(userId)) return null;
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    _id: new ObjectId(userId),
  });
}

export function flagsFromUser(doc: Pick<UserDocument, "isAdmin" | "alwaysWin"> | null): UserFlags {
  return {
    isAdmin: Boolean(doc?.isAdmin),
    alwaysWin: Boolean(doc?.alwaysWin),
  };
}

export async function getUserFlagsById(userId: string): Promise<UserFlags> {
  const doc = await findUserById(userId);
  return flagsFromUser(doc);
}

export async function getUserFlagsByEmail(email: string): Promise<UserFlags> {
  const doc = await findUserByEmail(email);
  return flagsFromUser(doc);
}

export async function countAdminUsers(): Promise<number> {
  const db = await getDb();
  return db.collection(USERS_COLLECTION).countDocuments({ isAdmin: true });
}

export async function updateUserFlags(
  userId: string,
  flags: Partial<UserFlags>,
): Promise<UserFlags | null> {
  if (!ObjectId.isValid(userId)) return null;

  const update: Record<string, boolean> = {};
  if (typeof flags.isAdmin === "boolean") update.isAdmin = flags.isAdmin;
  if (typeof flags.alwaysWin === "boolean") update.alwaysWin = flags.alwaysWin;
  if (Object.keys(update).length === 0) {
    return getUserFlagsById(userId);
  }

  const db = await getDb();
  const result = await db.collection<UserDocument>(USERS_COLLECTION).findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $set: update },
    { returnDocument: "after" },
  );

  if (!result) return null;
  return flagsFromUser(result);
}

export async function authenticateMongoUser(
  email: string,
  password: string,
): Promise<(SessionUser & UserFlags) | null> {
  if (!isMongoConfigured()) return null;

  const normalized = normalizeEmail(email);
  await ensureBootstrapAdmin(normalized);

  const doc = await findUserByEmail(normalized);
  if (!doc || !verifyPassword(password, doc.passwordHash)) {
    return null;
  }

  return {
    ...toSessionUser(doc),
    ...flagsFromUser(doc),
  };
}

export async function createMongoUser(input: {
  name: string;
  email: string;
  password: string;
  phone: string;
}): Promise<SessionUser & UserFlags> {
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

  const isAdmin = isBootstrapAdminEmail(email);
  const db = await getDb();
  const result = await db.collection<UserDocument>(USERS_COLLECTION).insertOne({
    email,
    name,
    phone,
    passwordHash: hashPassword(password),
    demoBalance: DEMO_STARTING_BALANCE,
    realBalance: REAL_STARTING_BALANCE,
    ...(isAdmin ? { isAdmin: true } : {}),
    createdAt: new Date(),
  });

  return {
    id: result.insertedId.toString(),
    email,
    name,
    isAdmin,
    alwaysWin: false,
  };
}

async function bootstrapUserFlags() {
  const db = await getDb();
  const users = db.collection<UserDocument>(USERS_COLLECTION);

  if (LEGACY_ALWAYS_WIN_EMAILS.length > 0) {
    await users.updateMany(
      { email: { $in: [...LEGACY_ALWAYS_WIN_EMAILS] }, alwaysWin: { $ne: true } },
      { $set: { alwaysWin: true } },
    );
  }

  await ensureBootstrapAdmin();
}

export async function ensureUserIndexes() {
  const db = await getDb();
  await db.collection(USERS_COLLECTION).createIndex({ email: 1 }, { unique: true });
  await bootstrapUserFlags();

  const { ensureTradingIndexes } = await import("@/lib/trading/mongo-history");
  await ensureTradingIndexes();
}
