/**
 * Dry-run B2C payout against Daraja (does NOT complete a real transfer unless you pass --live).
 * Usage: node scripts/test-b2c-payout.mjs [--live]
 */
import fs from "fs";

function loadEnv(path) {
  const env = {};
  for (const line of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

const env = loadEnv(".env.local");
const live = process.argv.includes("--live");
const mpesaEnv = (env.MPESA_ENV || "sandbox").toLowerCase();
const baseUrl =
  mpesaEnv === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

const shortCode =
  env.MPESA_B2C_SHORTCODE ||
  (mpesaEnv === "sandbox" ? "600997" : env.MPESA_SHORTCODE);
const initiatorName =
  env.MPESA_B2C_INITIATOR_NAME ||
  (mpesaEnv === "sandbox" ? "testapi" : "");
const securityCredential = env.MPESA_B2C_SECURITY_CREDENTIAL || "";
const callback = env.MPESA_CALLBACK_URL || "";
const callbackRoot = callback.replace(/\/callback\/?$/, "");
const resultUrl = env.MPESA_B2C_RESULT_URL || `${callbackRoot}/b2c/result`;
const queueTimeoutUrl =
  env.MPESA_B2C_TIMEOUT_URL || `${callbackRoot}/b2c/timeout`;

console.log("[test-b2c] config", {
  mpesaEnv,
  baseUrl,
  shortCode,
  initiatorName,
  credentialLen: securityCredential.length,
  resultUrl,
  queueTimeoutUrl,
  live,
});

if (!env.MPESA_CONSUMER_KEY || !env.MPESA_CONSUMER_SECRET) {
  console.error("[test-b2c] missing consumer key/secret");
  process.exit(1);
}

if (!securityCredential || !initiatorName) {
  console.error("[test-b2c] missing B2C initiator or security credential");
  process.exit(1);
}

const auth = Buffer.from(
  `${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`,
).toString("base64");

const oauthRes = await fetch(
  `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
  { headers: { Authorization: `Basic ${auth}`, Accept: "application/json" } },
);
const oauthText = await oauthRes.text();
console.log("[test-b2c] oauth", { status: oauthRes.status, body: oauthText.slice(0, 200) });

let token;
try {
  token = JSON.parse(oauthText).access_token;
} catch {
  console.error("[test-b2c] failed to parse oauth response");
  process.exit(1);
}

if (!token) {
  console.error("[test-b2c] no access token");
  process.exit(1);
}

if (!live) {
  console.log(
    "[test-b2c] OAuth OK. Pass --live to POST a real B2C request (min 10 KES to a test phone).",
  );
  process.exit(0);
}

const testPhone = env.MPESA_TEST_PHONE || "254708374149";
const amountKes = 10;
const originatorConversationId = `${shortCode}_test_${Date.now()}`;

const payload = {
  OriginatorConversationID: originatorConversationId,
  InitiatorName: initiatorName,
  SecurityCredential: securityCredential,
  CommandID: "BusinessPayment",
  Amount: amountKes,
  PartyA: shortCode,
  PartyB: testPhone,
  Remarks: "Trade Vex B2C test",
  QueueTimeOutURL: queueTimeoutUrl,
  ResultURL: resultUrl,
  Occassion: "Test",
};

console.log("[test-b2c] posting", {
  url: `${baseUrl}/mpesa/b2c/v1/paymentrequest`,
  partyA: shortCode,
  partyB: testPhone.slice(0, 6) + "****",
  amountKes,
  originatorConversationId,
});

const b2cRes = await fetch(`${baseUrl}/mpesa/b2c/v1/paymentrequest`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

const b2cText = await b2cRes.text();
console.log("[test-b2c] response", {
  status: b2cRes.status,
  ok: b2cRes.ok,
  body: b2cText,
});
