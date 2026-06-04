import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI?.trim();

const globalForMongo = globalThis as typeof globalThis & {
  _passtradesMongoPromise?: Promise<MongoClient>;
};

export function isMongoConfigured() {
  return Boolean(uri);
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Add your MongoDB Atlas connection string to .env.local",
    );
  }

  if (!globalForMongo._passtradesMongoPromise) {
    const client = new MongoClient(uri);
    globalForMongo._passtradesMongoPromise = client.connect();
  }

  return globalForMongo._passtradesMongoPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || "passtrades";
  return client.db(dbName);
}
