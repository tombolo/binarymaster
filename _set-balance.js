const fs = require("fs");
const dns = require("dns");
const { MongoClient } = require("mongodb");

dns.setServers(["172.22.182.212", "8.8.8.8", "8.8.4.4"]);

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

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

(async () => {
  let uri = env.MONGODB_URI;
  let client = new MongoClient(uri);
  try {
    await client.connect();
  } catch (e) {
    if (uri.startsWith("mongodb+srv://")) {
      uri = directMongoUri(uri);
      client = new MongoClient(uri);
      await client.connect();
    } else {
      throw e;
    }
  }
  const db = client.db(env.MONGODB_DB_NAME || "binaryprince");
  const email = "ndanumumo93@gmail.com";
  const before = await db
    .collection("users")
    .findOne({ email }, { projection: { email: 1, name: 1, realBalance: 1 } });

  if (!before) {
    const matches = await db
      .collection("users")
      .find(
        { email: { $regex: "ndanumumo93", $options: "i" } },
        { projection: { email: 1, realBalance: 1 } },
      )
      .toArray();
    console.log(JSON.stringify({ found: false, matches }, null, 2));
    await client.close();
    process.exit(1);
  }

  const result = await db.collection("users").updateOne({ email }, { $set: { realBalance: 50 } });
  const after = await db
    .collection("users")
    .findOne({ email }, { projection: { email: 1, name: 1, realBalance: 1 } });

  console.log(
    JSON.stringify(
      { matched: result.matchedCount, modified: result.modifiedCount, before, after },
      null,
      2,
    ),
  );
  await client.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
