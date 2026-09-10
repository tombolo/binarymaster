import { MongoClient, ServerApiVersion, type Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  _passtradesMongoPromise?: Promise<MongoClient>;
  _passtradesMongoUri?: string;
};

function getMongoUri(): string | undefined {
  return process.env.MONGODB_URI?.trim();
}

export function isMongoConfigured() {
  return Boolean(getMongoUri());
}

function createClient(uri: string) {
  return new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    serverSelectionTimeoutMS: 15_000,
    connectTimeoutMS: 15_000,
    maxPoolSize: 10,
  });
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Add your MongoDB Atlas connection string to .env.local",
    );
  }

  const cachedUri = globalForMongo._passtradesMongoUri;
  if (globalForMongo._passtradesMongoPromise && cachedUri !== uri) {
    globalForMongo._passtradesMongoPromise = undefined;
    globalForMongo._passtradesMongoUri = undefined;
  }

  if (!globalForMongo._passtradesMongoPromise) {
    globalForMongo._passtradesMongoUri = uri;
    const client = createClient(uri);
    globalForMongo._passtradesMongoPromise = client.connect().catch((error) => {
      globalForMongo._passtradesMongoPromise = undefined;
      globalForMongo._passtradesMongoUri = undefined;
      throw error;
    });
  }

  return globalForMongo._passtradesMongoPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const configured = process.env.MONGODB_DB_NAME?.trim();
  // Prefer BINARY PRINCE DB; never reuse legacy brand DB names by accident.
  const legacyNames = new Set(["passtrades", "naopro", "cryptonic", "flexpesa"]);
  const dbName =
    !configured || legacyNames.has(configured.toLowerCase()) ? "binaryprince" : configured;
  return client.db(dbName);
}
