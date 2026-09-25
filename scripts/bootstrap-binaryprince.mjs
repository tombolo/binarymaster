/**
 * Creates the `binaryprince` database (via first write) and seeds admin logins.
 * Usage: node scripts/bootstrap-binaryprince.mjs
 */
import fs from "fs";
import dns from "dns";
import path from "path";
import { randomBytes, scryptSync } from "crypto";
import { fileURLToPath } from "url";
import { MongoClient } from "mongodb";

dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const envPath = path.join(root, ".env.local");

const env = Object.fromEntries(
  fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function directMongoUri(srvUri) {
  const match = srvUri.match(/^mongodb\+srv:\/\/([^@]+)@([^/?]+)(.*)$/);
  if (!match) return srvUri;
  const [, creds, , params] = match;
  const hosts = [
    "ac-7qhjoui-shard-00-00.86gyvuu.mongodb.net:27017",
    "ac-7qhjoui-shard-00-01.86gyvuu.mongodb.net:27017",
    "ac-7qhjoui-shard-00-02.86gyvuu.mongodb.net:27017",
  ].join(",");
  const qs = params && params.startsWith("?") ? params.slice(1) : params || "";
  const extra = [qs, "ssl=true", "replicaSet=atlas-7qhjoui-shard-0", "authSource=admin"]
    .filter(Boolean)
    .join("&");
  return `mongodb://${creds}@${hosts}/?${extra}`;
}

const configured = env.MONGODB_DB_NAME?.trim();
const legacyNames = new Set(["passtrades", "naopro", "cryptonic", "flexpesa"]);
const dbName =
  !configured || legacyNames.has(configured.toLowerCase()) ? "binaryprince" : configured;

const seeds = [
  {
    username: (env.ADMIN_USERNAME || "chaalamain5618").trim().toLowerCase(),
    password: env.ADMIN_PASSWORD || "chaalamain5618#",
    name: env.ADMIN_NAME || "Cryptonic Hub Admin",
  },
];

const baseUri = env.MONGODB_URI;
if (!baseUri) {
  throw new Error("MONGODB_URI missing in .env.local");
}

async function connect() {
  let uri = baseUri;
  let client = new MongoClient(uri);
  try {
    await client.connect();
    return client;
  } catch (error) {
    if (!uri.startsWith("mongodb+srv://")) throw error;
    console.warn("SRV connect failed, retrying with direct shard hosts…");
    await client.close().catch(() => {});
    uri = directMongoUri(uri);
    client = new MongoClient(uri);
    await client.connect();
    return client;
  }
}

const client = await connect();
const db = client.db(dbName);
const admins = db.collection("admins");

await admins.createIndex({ username: 1 }, { unique: true });

const now = new Date();
for (const seed of seeds) {
  const existing = await admins.findOne({ username: seed.username });
  if (!existing) {
    await admins.insertOne({
      username: seed.username,
      passwordHash: hashPassword(seed.password),
      name: seed.name,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`Created admin: ${seed.username}`);
  } else {
    await admins.updateOne(
      { _id: existing._id },
      {
        $set: {
          passwordHash: hashPassword(seed.password),
          name: seed.name,
          updatedAt: now,
        },
      },
    );
    console.log(`Updated admin: ${seed.username}`);
  }
}

const removed = await admins.deleteMany({
  username: { $nin: seeds.map((seed) => seed.username) },
});
if (removed.deletedCount > 0) {
  console.log(`Removed ${removed.deletedCount} extra admin account(s)`);
}

const balances = await db.collection("users").updateMany({}, { $set: { realBalance: 0 } });
console.log(`Real balances set to 0 (${balances.modifiedCount} updated, ${balances.matchedCount} users)`);

await db.collection("_meta").updateOne(
  { _id: "app" },
  {
    $set: {
      name: "BINARY PRINCE",
      dbName,
      bootstrappedAt: now,
    },
  },
  { upsert: true },
);

const count = await admins.countDocuments();
console.log(`Database ready: ${dbName} (${count} admin account(s))`);
for (const seed of seeds) {
  console.log(`  - ${seed.username}`);
}
await client.close();
