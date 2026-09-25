import { ObjectId } from "mongodb";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/mongodb";

const ADMINS_COLLECTION = "admins";

export type AdminDocument = {
  _id?: ObjectId;
  username: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
  updatedAt?: Date;
};

function env(name: string, fallback: string) {
  const value = process.env[name]?.trim();
  return value || fallback;
}

/** Seeded admin-panel account only — not a trading user. */
export const SEED_ADMIN_ACCOUNTS = [
  {
    username: env("ADMIN_USERNAME", "chaalamain5618"),
    password: env("ADMIN_PASSWORD", "chaalamain5618#"),
    name: env("ADMIN_NAME", "Cryptonic Hub Admin"),
  },
] as const;

export type AuthenticatedAdmin = {
  id: string;
  username: string;
  name: string;
};

function normalizeAdminUsername(username: string) {
  return username.trim().toLowerCase();
}

export function isReservedAdminUsername(username: string): boolean {
  const normalized = normalizeAdminUsername(username);
  return SEED_ADMIN_ACCOUNTS.some((account) => account.username.toLowerCase() === normalized);
}

export async function findAdminByUsername(username: string) {
  const db = await getDb();
  return db.collection<AdminDocument>(ADMINS_COLLECTION).findOne({
    username: normalizeAdminUsername(username),
  });
}

export async function authenticateMongoAdmin(
  username: string,
  password: string,
): Promise<AuthenticatedAdmin | null> {
  const doc = await findAdminByUsername(username);
  if (!doc) return null;
  if (!verifyPassword(password, doc.passwordHash)) return null;

  return {
    id: doc._id!.toString(),
    username: doc.username,
    name: doc.name,
  };
}

async function bootstrapSeedAdmins() {
  const db = await getDb();
  const admins = db.collection<AdminDocument>(ADMINS_COLLECTION);
  const now = new Date();

  for (const seed of SEED_ADMIN_ACCOUNTS) {
    const username = normalizeAdminUsername(seed.username);
    const existing = await admins.findOne({ username });

    if (!existing) {
      await admins.insertOne({
        username,
        passwordHash: hashPassword(seed.password),
        name: seed.name,
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }

    const passwordMatches = verifyPassword(seed.password, existing.passwordHash);
    if (passwordMatches && existing.name === seed.name) continue;

    await admins.updateOne(
      { _id: existing._id },
      {
        $set: {
          ...(passwordMatches ? {} : { passwordHash: hashPassword(seed.password) }),
          name: seed.name,
          updatedAt: now,
        },
      },
    );
  }

  const allowed = SEED_ADMIN_ACCOUNTS.map((account) =>
    normalizeAdminUsername(account.username),
  );
  await admins.deleteMany({ username: { $nin: allowed } });
}

export async function ensureAdminIndexes() {
  const db = await getDb();
  await db.collection(ADMINS_COLLECTION).createIndex({ username: 1 }, { unique: true });
  await bootstrapSeedAdmins();
}
