/**
 * Admin-panel identity helpers.
 * Accounts live in the MongoDB `admins` collection (see mongo-admins.ts).
 */

import { SEED_ADMIN_ACCOUNTS } from "@/lib/auth/mongo-admins";

/** @deprecated Prefer SEED_ADMIN_ACCOUNTS / authenticateAdmin */
export const ADMIN_USERNAME = SEED_ADMIN_ACCOUNTS[0].username;
/** @deprecated Prefer authenticateAdmin — passwords are hashed in MongoDB */
export const ADMIN_PASSWORD = SEED_ADMIN_ACCOUNTS[0].password;
/** @deprecated Prefer SEED_ADMIN_ACCOUNTS */
export const ADMIN_DISPLAY_NAME = SEED_ADMIN_ACCOUNTS[0].name;

export {
  isReservedAdminUsername,
  SEED_ADMIN_ACCOUNTS,
} from "@/lib/auth/mongo-admins";
export { authenticateAdmin } from "@/lib/auth/admins";
