import { isMongoConfigured } from "@/lib/db/mongodb";
import {
  authenticateMongoUser,
  createMongoUser,
  ensureUserIndexes,
  type UserFlags,
} from "@/lib/auth/mongo-users";
import type { SessionUser } from "@/lib/auth/types";

export { isMongoConfigured };

let indexesReady: Promise<void> | null = null;

function prepareDatabase() {
  if (!indexesReady) {
    indexesReady = ensureUserIndexes().catch((error) => {
      indexesReady = null;
      throw error;
    });
  }
  return indexesReady;
}

export async function authenticateUser(
  identifier: string,
  password: string,
): Promise<(SessionUser & UserFlags) | null> {
  if (!isMongoConfigured()) {
    throw new Error(
      "Database is not configured. Set MONGODB_URI in .env.local with your MongoDB Atlas connection string.",
    );
  }

  await prepareDatabase();
  return authenticateMongoUser(identifier, password);
}

export async function createUser(input: {
  name: string;
  username: string;
  email: string;
  password: string;
  phone: string;
}): Promise<SessionUser & UserFlags> {
  if (!isMongoConfigured()) {
    throw new Error(
      "Database is not configured. Set MONGODB_URI in .env.local with your MongoDB Atlas connection string.",
    );
  }

  await prepareDatabase();
  return createMongoUser(input);
}
