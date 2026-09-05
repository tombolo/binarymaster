import { ObjectId } from "mongodb";

import { DEMO_STARTING_BALANCE, REAL_STARTING_BALANCE } from "@/lib/account/constants";
import { getSoleAdminEmail, isSoleAdminEmail } from "@/lib/auth/admin-access";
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
  return isSoleAdminEmail(email);
}

/** Keep isAdmin true only for the sole admin email. Safe on every login/signup. */
export async function ensureBootstrapAdmin(email?: string) {
  const soleAdmin = getSoleAdminEmail();
  const db = await getDb();
  const users = db.collection<UserDocument>(USERS_COLLECTION);

  // Demote everyone else first so leftover flags never open /admin.
  await users.updateMany(
    { email: { $ne: soleAdmin }, isAdmin: true },
    { $set: { isAdmin: false } },
  );

  if (email && normalizeEmail(email) !== soleAdmin) return;

  await users.updateOne(
    { email: soleAdmin, isAdmin: { $ne: true } },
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

export type AdminUserUpdate = {
  name?: string;
  email?: string;
  phone?: string | null;
  realBalance?: number;
  demoBalance?: number;
  isAdmin?: boolean;
  alwaysWin?: boolean;
  password?: string;
};

export type AdminUserDetail = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  realBalance: number;
  demoBalance: number;
  isAdmin: boolean;
  alwaysWin: boolean;
  createdAt: string;
};

function toAdminUserDetail(doc: UserDocument): AdminUserDetail {
  const createdAt =
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : new Date(doc.createdAt ?? Date.now()).toISOString();
  return {
    id: doc._id!.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone ?? null,
    realBalance: Number(doc.realBalance) || 0,
    demoBalance: Number(doc.demoBalance) || 0,
    ...flagsFromUser(doc),
    createdAt,
  };
}

export async function updateAdminUser(
  userId: string,
  input: AdminUserUpdate,
): Promise<AdminUserDetail | null> {
  if (!ObjectId.isValid(userId)) return null;

  const existing = await findUserById(userId);
  if (!existing) return null;

  const $set: Record<string, unknown> = {};

  if (typeof input.name === "string") {
    const name = input.name.trim();
    if (!name) throw new Error("Name is required");
    $set.name = name;
  }

  if (typeof input.email === "string") {
    const email = normalizeEmail(input.email);
    if (!email || !email.includes("@")) throw new Error("A valid email is required");
    if (email !== existing.email) {
      if (isSoleAdminEmail(existing.email)) {
        throw new Error("Cannot change the designated admin account email");
      }
      if (isSoleAdminEmail(email)) {
        throw new Error("That email is reserved for the designated admin account");
      }
      const clash = await findUserByEmail(email);
      if (clash) throw new Error("An account with this email already exists");
    }
    $set.email = email;
  }

  if (input.phone !== undefined) {
    if (input.phone === null || input.phone.trim() === "") {
      $set.phone = "";
    } else {
      const phone = normalizeMpesaPhone(input.phone);
      if (!phone) throw new Error("Enter a valid M-Pesa phone number (e.g. 0712345678)");
      $set.phone = phone;
    }
  }

  if (typeof input.realBalance === "number") {
    if (!Number.isFinite(input.realBalance) || input.realBalance < 0) {
      throw new Error("Real balance must be a non-negative number");
    }
    $set.realBalance = Math.round(input.realBalance * 100) / 100;
  }

  if (typeof input.demoBalance === "number") {
    if (!Number.isFinite(input.demoBalance) || input.demoBalance < 0) {
      throw new Error("Demo balance must be a non-negative number");
    }
    $set.demoBalance = Math.round(input.demoBalance * 100) / 100;
  }

  if (typeof input.isAdmin === "boolean") {
    // Admin access is locked to the sole admin email — cannot be granted/removed via panel.
    if (input.isAdmin !== isSoleAdminEmail(existing.email)) {
      throw new Error("Admin access is reserved for the designated admin account only");
    }
  }
  if (typeof input.alwaysWin === "boolean") $set.alwaysWin = input.alwaysWin;

  if (typeof input.password === "string" && input.password.length > 0) {
    if (input.password.length < 8) {
      throw new Error("Password must be at least 8 characters");
    }
    $set.passwordHash = hashPassword(input.password);
  }

  if (Object.keys($set).length === 0) {
    return toAdminUserDetail(existing);
  }

  const db = await getDb();
  const result = await db.collection<UserDocument>(USERS_COLLECTION).findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $set },
    { returnDocument: "after" },
  );

  if (!result) return null;
  return toAdminUserDetail(result);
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
