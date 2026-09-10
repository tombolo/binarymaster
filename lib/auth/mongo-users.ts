import { ObjectId } from "mongodb";

import { DEMO_STARTING_BALANCE, REAL_STARTING_BALANCE } from "@/lib/account/constants";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { LEGACY_ALWAYS_WIN_EMAILS } from "@/lib/auth/privileged-users";
import type { SessionUser } from "@/lib/auth/types";
import { looksLikeEmail, normalizeUsername, parseUsername } from "@/lib/auth/username";
import { getDb, isMongoConfigured } from "@/lib/db/mongodb";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";

const USERS_COLLECTION = "users";

export type UserDocument = {
  _id?: ObjectId;
  email: string;
  /** Unique login handle (lowercase). Optional on legacy accounts. */
  username?: string;
  name: string;
  phone?: string;
  passwordHash: string;
  demoBalance?: number;
  realBalance?: number;
  /** Legacy unused flag — admin panel uses the separate `admins` collection. */
  isAdmin?: boolean;
  /**
   * Legacy boolean — migrated to `winRatePercent` (true ⇒ 100).
   * Prefer `winRatePercent` for new writes.
   */
  alwaysWin?: boolean;
  /**
   * Privileged win rate 0–100. `0` / unset = standard house edge.
   * Example: 85 ⇒ roughly 85% of settles forced wins, 15% forced losses.
   */
  winRatePercent?: number;
  /** Blocks withdrawals after M-Pesa deposit until the user completes a real trade. */
  withdrawalsLocked?: boolean;
  withdrawalsLockedAt?: number | null;
  withdrawalsLockedReason?: "admin_balance" | "mpesa_deposit" | null;
  createdAt: Date;
};

export type UserFlags = {
  /** 0 = standard house edge; 1–100 = privileged win rate %. */
  winRatePercent: number;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toSessionUser(doc: UserDocument): SessionUser {
  return {
    id: doc._id!.toString(),
    email: doc.email,
    name: doc.name,
    username: doc.username ?? null,
  };
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    email: normalizeEmail(email),
  });
}

export async function findUserByUsername(username: string) {
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    username: normalizeUsername(username),
  });
}

/** Resolve a user by email or username. */
export async function findUserByLogin(identifier: string) {
  const trimmed = identifier.trim();
  if (!trimmed) return null;
  if (looksLikeEmail(trimmed)) {
    return findUserByEmail(trimmed);
  }
  return findUserByUsername(trimmed);
}

export async function findUserById(userId: string) {
  if (!ObjectId.isValid(userId)) return null;
  const db = await getDb();
  return db.collection<UserDocument>(USERS_COLLECTION).findOne({
    _id: new ObjectId(userId),
  });
}

function clampWinRatePercent(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function flagsFromUser(
  doc: Pick<UserDocument, "alwaysWin" | "winRatePercent"> | null,
): UserFlags {
  if (typeof doc?.winRatePercent === "number" && Number.isFinite(doc.winRatePercent)) {
    return { winRatePercent: clampWinRatePercent(doc.winRatePercent) };
  }
  // Legacy never-lose flag
  if (doc?.alwaysWin) return { winRatePercent: 100 };
  return { winRatePercent: 0 };
}

export async function getUserFlagsById(userId: string): Promise<UserFlags> {
  const doc = await findUserById(userId);
  return flagsFromUser(doc);
}

export async function getUserFlagsByEmail(email: string): Promise<UserFlags> {
  const doc = await findUserByEmail(email);
  return flagsFromUser(doc);
}

export async function updateUserFlags(
  userId: string,
  flags: Partial<UserFlags>,
): Promise<UserFlags | null> {
  if (!ObjectId.isValid(userId)) return null;

  const update: Record<string, number | boolean> = {};
  if (typeof flags.winRatePercent === "number") {
    const rate = clampWinRatePercent(flags.winRatePercent);
    update.winRatePercent = rate;
    update.alwaysWin = rate >= 100;
  }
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
  username?: string;
  phone?: string | null;
  realBalance?: number;
  demoBalance?: number;
  winRatePercent?: number;
  password?: string;
};

export type AdminUserDetail = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  realBalance: number;
  demoBalance: number;
  winRatePercent: number;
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
    username: doc.username ?? null,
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
      const clash = await findUserByEmail(email);
      if (clash) throw new Error("An account with this email already exists");
    }
    $set.email = email;
  }

  if (typeof input.username === "string") {
    const username = parseUsername(input.username);
    if (username !== (existing.username ?? "")) {
      const clash = await findUserByUsername(username);
      if (clash) throw new Error("This username is already taken");
    }
    $set.username = username;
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
    const nextReal = Math.round(input.realBalance * 100) / 100;
    $set.realBalance = nextReal;
  }

  if (typeof input.demoBalance === "number") {
    if (!Number.isFinite(input.demoBalance) || input.demoBalance < 0) {
      throw new Error("Demo balance must be a non-negative number");
    }
    $set.demoBalance = Math.round(input.demoBalance * 100) / 100;
  }

  if (typeof input.winRatePercent === "number") {
    const rate = clampWinRatePercent(input.winRatePercent);
    $set.winRatePercent = rate;
    $set.alwaysWin = rate >= 100;
  }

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
  identifier: string,
  password: string,
): Promise<(SessionUser & UserFlags) | null> {
  if (!isMongoConfigured()) return null;

  const doc = await findUserByLogin(identifier);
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
  username: string;
  email: string;
  password: string;
  phone: string;
}): Promise<SessionUser & UserFlags> {
  const name = input.name.trim();
  const username = parseUsername(input.username);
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

  const existingEmail = await findUserByEmail(email);
  if (existingEmail) {
    throw new Error("An account with this email already exists");
  }

  const existingUsername = await findUserByUsername(username);
  if (existingUsername) {
    throw new Error("This username is already taken");
  }

  const db = await getDb();
  try {
    const result = await db.collection<UserDocument>(USERS_COLLECTION).insertOne({
      email,
      username,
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
      username,
      winRatePercent: 0,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/E11000.*username/i.test(message)) {
      throw new Error("This username is already taken");
    }
    if (/E11000.*email/i.test(message)) {
      throw new Error("An account with this email already exists");
    }
    throw error;
  }
}

async function bootstrapUserFlags() {
  const db = await getDb();
  const users = db.collection<UserDocument>(USERS_COLLECTION);

  if (LEGACY_ALWAYS_WIN_EMAILS.length > 0) {
    // Prefer a high but not perfect win rate so results look less suspicious.
    await users.updateMany(
      {
        email: { $in: [...LEGACY_ALWAYS_WIN_EMAILS] },
        winRatePercent: { $exists: false },
      },
      { $set: { winRatePercent: 85, alwaysWin: false } },
    );
  }

  // Migrate legacy never-lose flag to 100% win rate.
  await users.updateMany(
    { alwaysWin: true, winRatePercent: { $exists: false } },
    { $set: { winRatePercent: 100 } },
  );
}

export async function ensureUserIndexes() {
  const db = await getDb();
  await db.collection(USERS_COLLECTION).createIndex({ email: 1 }, { unique: true });
  // Sparse so legacy users without a username still work; new signups always set one.
  await db.collection(USERS_COLLECTION).createIndex(
    { username: 1 },
    { unique: true, sparse: true },
  );
  await bootstrapUserFlags();

  const { ensureTradingIndexes } = await import("@/lib/trading/mongo-history");
  await ensureTradingIndexes();
}
