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
const baseUrl = "https://api.safaricom.co.ke";
const auth = Buffer.from(`${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`).toString("base64");
const oauthRes = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
  headers: { Authorization: `Basic ${auth}` },
});
const token = (await oauthRes.json()).access_token;
const shortCode = env.MPESA_B2C_SHORTCODE || env.MPESA_SHORTCODE;
const payload = {
  InitiatorName: env.MPESA_B2C_INITIATOR_NAME,
  SecurityCredential: env.MPESA_B2C_SECURITY_CREDENTIAL,
  CommandID: "BusinessPayment",
  Amount: 10,
  PartyA: shortCode,
  PartyB: "254708374149",
  Remarks: "test",
  QueueTimeOutURL: "https://tradevex.site/api/payments/mpesa/b2c/timeout",
  ResultURL: "https://tradevex.site/api/payments/mpesa/b2c/result",
  Occassion: "Test",
};

for (const path of [
  "/mpesa/b2c/v1/paymentrequest",
  "/mpesa/b2c/v3/paymentrequest",
  "/mpesa/b2c/v2/paymentrequest",
]) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      OriginatorConversationID: `${shortCode}_ver_${path.replace(/\//g, "_")}_${Date.now()}`,
    }),
  });
  const text = await res.text();
  console.log(path, res.status, text.slice(0, 300));
}
