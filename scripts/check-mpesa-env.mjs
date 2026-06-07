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

async function probeOAuth(url, key, secret) {
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch(url, {
    headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
  });
  const text = await res.text();
  let hasToken = false;
  try {
    hasToken = Boolean(JSON.parse(text).access_token);
  } catch {
    /* ignore */
  }
  return { ok: res.ok && hasToken, status: res.status, hasToken };
}

const env = loadEnv(".env.local");
const checks = [];

function req(name) {
  const v = env[name];
  const ok = Boolean(v);
  checks.push({ name, ok, detail: ok ? "set" : "missing" });
  return v;
}

const mpesaEnv = req("MPESA_ENV");
req("MPESA_CONSUMER_KEY");
req("MPESA_CONSUMER_SECRET");
const callback = req("MPESA_CALLBACK_URL");
req("MPESA_SHORTCODE");
req("MPESA_PASSKEY");
const b2cInit = req("MPESA_B2C_INITIATOR_NAME");
const b2cCred = req("MPESA_B2C_SECURITY_CREDENTIAL");

if (b2cCred) {
  const base64Ok = /^[A-Za-z0-9+/]+=*$/.test(b2cCred);
  const len = b2cCred.length;
  checks.push({
    name: "B2C credential format",
    ok: base64Ok && len > 200,
    detail: `base64=${base64Ok}, len=${len}`,
  });
}

if (callback && !callback.startsWith("https://")) {
  checks.push({ name: "MPESA_CALLBACK_URL https", ok: false, detail: "must be https" });
}

const b2cResult = callback ? callback.replace(/\/callback\/?$/, "/b2c/result") : "";
const b2cTimeout = callback ? callback.replace(/\/callback\/?$/, "/b2c/timeout") : "";
checks.push({
  name: "Derived B2C result URL",
  ok: b2cResult.includes("/b2c/result"),
  detail: b2cResult,
});
checks.push({
  name: "Derived B2C timeout URL",
  ok: b2cTimeout.includes("/b2c/timeout"),
  detail: b2cTimeout,
});

if (env.MPESA_TRANSACTION_TYPE === "CustomerBuyGoodsOnline") {
  checks.push({
    name: "Till STK mapping",
    ok: Boolean(env.MPESA_STORE_NUMBER && env.MPESA_TILL_NUMBER),
    detail: `store=${env.MPESA_STORE_NUMBER ?? "unset"}, till=${env.MPESA_TILL_NUMBER ?? "unset"}`,
  });
}

let oauth = null;
if (env.MPESA_CONSUMER_KEY && env.MPESA_CONSUMER_SECRET) {
  oauth = {
    production: await probeOAuth(
      "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
      env.MPESA_CONSUMER_KEY,
      env.MPESA_CONSUMER_SECRET,
    ),
    sandbox: await probeOAuth(
      "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
      env.MPESA_CONSUMER_KEY,
      env.MPESA_CONSUMER_SECRET,
    ),
  };

  checks.push({
    name: `OAuth production (MPESA_ENV=${mpesaEnv})`,
    ok: mpesaEnv === "production" ? oauth.production.ok : true,
    detail: `status ${oauth.production.status}, token=${oauth.production.hasToken}`,
  });

  if (mpesaEnv === "production" && oauth.sandbox.ok && !oauth.production.ok) {
    checks.push({
      name: "OAuth env mismatch",
      ok: false,
      detail: "keys work on sandbox, not production",
    });
  }
  if (mpesaEnv === "production" && oauth.production.ok) {
    checks.push({ name: "Production OAuth", ok: true, detail: "consumer key/secret valid" });
  }
}

const failed = checks.filter((c) => !c.ok);
console.log(
  JSON.stringify(
    {
      ok: failed.length === 0,
      failedCount: failed.length,
      checks,
      oauth,
      b2cShortCode: env.MPESA_B2C_SHORTCODE || env.MPESA_SHORTCODE,
      b2cInitiator: b2cInit,
      callbackHost: callback ? new URL(callback).host : null,
    },
    null,
    2,
  ),
);
