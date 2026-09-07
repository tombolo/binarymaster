import { isMongoConfigured } from "@/lib/db/mongodb";
import {
  authenticateMongoAdmin,
  ensureAdminIndexes,
  type AuthenticatedAdmin,
} from "@/lib/auth/mongo-admins";

export type { AuthenticatedAdmin };
export { isReservedAdminUsername, SEED_ADMIN_ACCOUNTS } from "@/lib/auth/mongo-admins";

let indexesReady: Promise<void> | null = null;

function prepareAdminDatabase() {
  if (!indexesReady) {
    indexesReady = ensureAdminIndexes().catch((error) => {
      indexesReady = null;
      throw error;
    });
  }
  return indexesReady;
}

export async function authenticateAdmin(
  username: string,
  password: string,
): Promise<AuthenticatedAdmin | null> {
  if (!isMongoConfigured()) {
    throw new Error(
      "Database is not configured. Set MONGODB_URI in .env.local with your MongoDB Atlas connection string.",
    );
  }

  await prepareAdminDatabase();
  return authenticateMongoAdmin(username, password);
}
