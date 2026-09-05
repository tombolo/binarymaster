import { ObjectId } from "mongodb";

import { getDb } from "@/lib/db/mongodb";

const USERS_COLLECTION = "users";

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  emailVerified: boolean;
  createdAt: string | null;
};

type UserProfileDocument = {
  _id: ObjectId;
  email: string;
  name: string;
  username?: string;
  phone?: string;
  createdAt?: Date;
  emailVerified?: boolean;
};

function toUserProfile(doc: UserProfileDocument): UserProfile {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    username: doc.username ?? null,
    phone: doc.phone ?? null,
    emailVerified: Boolean(doc.emailVerified),
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
  };
}

export async function getUserMpesaPhone(userId: string): Promise<string | null> {
  const profile = await getUserProfile(userId);
  return profile?.phone ?? null;
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (!ObjectId.isValid(userId)) return null;

  const db = await getDb();
  const doc = await db.collection<UserProfileDocument>(USERS_COLLECTION).findOne({
    _id: new ObjectId(userId),
  });

  return doc ? toUserProfile(doc) : null;
}

export async function updateUserName(userId: string, name: string): Promise<UserProfile | null> {
  if (!ObjectId.isValid(userId)) return null;

  const db = await getDb();
  const result = await db.collection<UserProfileDocument>(USERS_COLLECTION).findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $set: { name } },
    { returnDocument: "after" },
  );

  return result ? toUserProfile(result) : null;
}
