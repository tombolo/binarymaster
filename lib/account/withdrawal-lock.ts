import { ObjectId } from "mongodb";

import { WITHDRAWALS_LOCKED_MESSAGE } from "@/lib/account/constants";
import { getDb } from "@/lib/db/mongodb";

export { WITHDRAWALS_LOCKED_MESSAGE };

const USERS_COLLECTION = "users";

export type WithdrawalsLockReason = "admin_balance" | "mpesa_deposit";

export type WithdrawalsLockState = {
  locked: boolean;
  reason: WithdrawalsLockReason | null;
  lockedAt: number | null;
};

type UserLockDocument = {
  _id?: ObjectId;
  withdrawalsLocked?: boolean;
  withdrawalsLockedAt?: number | null;
  withdrawalsLockedReason?: WithdrawalsLockReason | null;
};

function parseUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }
  return new ObjectId(userId);
}

export async function getWithdrawalsLockState(userId: string): Promise<WithdrawalsLockState> {
  const db = await getDb();
  const doc = await db.collection<UserLockDocument>(USERS_COLLECTION).findOne(
    { _id: parseUserId(userId) },
    { projection: { withdrawalsLocked: 1, withdrawalsLockedAt: 1, withdrawalsLockedReason: 1 } },
  );

  if (!doc?.withdrawalsLocked) {
    return { locked: false, reason: null, lockedAt: null };
  }

  // Legacy admin-balance locks no longer block withdrawals.
  if (doc.withdrawalsLockedReason === "admin_balance") {
    return { locked: false, reason: null, lockedAt: null };
  }

  return {
    locked: true,
    reason: doc.withdrawalsLockedReason ?? null,
    lockedAt: typeof doc.withdrawalsLockedAt === "number" ? doc.withdrawalsLockedAt : null,
  };
}

export async function lockWithdrawals(
  userId: string,
  reason: WithdrawalsLockReason,
): Promise<void> {
  const db = await getDb();
  const result = await db.collection(USERS_COLLECTION).updateOne(
    { _id: parseUserId(userId) },
    {
      $set: {
        withdrawalsLocked: true,
        withdrawalsLockedAt: Date.now(),
        withdrawalsLockedReason: reason,
      },
    },
  );

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }
}

export async function unlockWithdrawals(userId: string): Promise<void> {
  const db = await getDb();
  await db.collection(USERS_COLLECTION).updateOne(
    { _id: parseUserId(userId) },
    {
      $set: {
        withdrawalsLocked: false,
        withdrawalsLockedAt: null,
        withdrawalsLockedReason: null,
      },
    },
  );
}

/** Throws if the user cannot withdraw yet. */
export async function assertWithdrawalsAllowed(userId: string): Promise<void> {
  const state = await getWithdrawalsLockState(userId);
  if (state.locked) {
    throw new Error(WITHDRAWALS_LOCKED_MESSAGE);
  }
}
