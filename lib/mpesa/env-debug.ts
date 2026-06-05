import {
  readEnv,
  getMpesaConfig,
  isMpesaConfigured,
  resolveStkShortCodes,
  type MpesaEnvironment,
} from "@/lib/mpesa/config";
import { charCodeSample } from "@/lib/mpesa/env-sanitize";
import { credentialFingerprint, maskSecret } from "@/lib/mpesa/logger";
import { probeMpesaOAuthBoth } from "@/lib/mpesa/oauth-probe";

export type MpesaEnvSnapshot = {
  configured: boolean;
  mpesaEnvRaw: string;
  mpesaEnvResolved: MpesaEnvironment;
  vars: {
    MPESA_CONSUMER_KEY: {
      set: boolean;
      length: number;
      mask: string;
      fingerprint: string;
      prefix: string;
      charCodes: number[];
    };
    MPESA_CONSUMER_SECRET: {
      set: boolean;
      length: number;
      mask: string;
      fingerprint: string;
      charCodes: number[];
    };
    MPESA_CALLBACK_URL: { set: boolean; value: string };
    MPESA_SHORTCODE: { set: boolean; value: string };
    MPESA_HEAD_OFFICE: { set: boolean; value: string };
    MPESA_TRANSACTION_TYPE: { set: boolean; value: string };
    MPESA_PASSKEY: { set: boolean; length: number; mask: string };
    MPESA_KES_PER_USD: { set: boolean; value: string };
  };
  resolved?: {
    baseUrl: string;
    shortCode: string;
    headOffice: string | null;
    transactionType: string;
    stkBusinessShortCode: string;
    stkPartyB: string;
    usingSandboxDefaults: boolean;
    kesPerUsd: number;
  };
  nodeVersion: string;
  vercelEnv: string | null;
};

export function buildMpesaEnvSnapshot(): MpesaEnvSnapshot {
  const key = readEnv("MPESA_CONSUMER_KEY");
  const secret = readEnv("MPESA_CONSUMER_SECRET");
  const callback = readEnv("MPESA_CALLBACK_URL");
  const shortcode = readEnv("MPESA_SHORTCODE");
  const headOffice = readEnv("MPESA_HEAD_OFFICE");
  const transactionType = readEnv("MPESA_TRANSACTION_TYPE");
  const passkey = readEnv("MPESA_PASSKEY");
  const kesPerUsd = readEnv("MPESA_KES_PER_USD");
  const mpesaEnvRaw = readEnv("MPESA_ENV") || "(unset → sandbox)";

  let mpesaEnvResolved: MpesaEnvironment = "sandbox";
  let resolved: MpesaEnvSnapshot["resolved"];

  try {
    const cfg = getMpesaConfig();
    const stkCodes = resolveStkShortCodes(cfg);
    mpesaEnvResolved = cfg.env;
    resolved = {
      baseUrl: cfg.baseUrl,
      shortCode: cfg.shortCode,
      headOffice: cfg.headOffice,
      transactionType: cfg.transactionType,
      stkBusinessShortCode: stkCodes.businessShortCode,
      stkPartyB: stkCodes.partyB,
      usingSandboxDefaults: cfg.usingSandboxDefaults,
      kesPerUsd: cfg.kesPerUsd,
    };
  } catch {
    mpesaEnvResolved =
      mpesaEnvRaw.toLowerCase() === "production" ? "production" : "sandbox";
  }

  return {
    configured: isMpesaConfigured(),
    mpesaEnvRaw,
    mpesaEnvResolved,
    vars: {
      MPESA_CONSUMER_KEY: {
        set: Boolean(key),
        length: key.length,
        mask: maskSecret(key),
        fingerprint: credentialFingerprint(key),
        prefix: key.slice(0, 4),
        charCodes: charCodeSample(key),
      },
      MPESA_CONSUMER_SECRET: {
        set: Boolean(secret),
        length: secret.length,
        mask: maskSecret(secret),
        fingerprint: credentialFingerprint(secret),
        charCodes: charCodeSample(secret),
      },
      MPESA_CALLBACK_URL: { set: Boolean(callback), value: callback || "(empty)" },
      MPESA_SHORTCODE: { set: Boolean(shortcode), value: shortcode || "(empty → default in sandbox)" },
      MPESA_HEAD_OFFICE: {
        set: Boolean(headOffice),
        value: headOffice || "(empty — set store/head office for till agent accounts)",
      },
      MPESA_TRANSACTION_TYPE: {
        set: Boolean(transactionType),
        value: transactionType || "(empty → CustomerPayBillOnline)",
      },
      MPESA_PASSKEY: {
        set: Boolean(passkey),
        length: passkey.length,
        mask: maskSecret(passkey),
      },
      MPESA_KES_PER_USD: { set: Boolean(kesPerUsd), value: kesPerUsd || "130 (default)" },
    },
    resolved,
    nodeVersion: process.version,
    vercelEnv: process.env.VERCEL_ENV ?? null,
  };
}

export async function buildMpesaFailureDebug(extra?: Record<string, unknown>) {
  const envSnapshot = buildMpesaEnvSnapshot();
  const key = readEnv("MPESA_CONSUMER_KEY");
  const secret = readEnv("MPESA_CONSUMER_SECRET");

  let oauthProbes: Awaited<ReturnType<typeof probeMpesaOAuthBoth>> | null = null;
  if (key && secret) {
    oauthProbes = await probeMpesaOAuthBoth(key, secret);
  }

  return {
    ...extra,
    envSnapshot,
    oauthProbes,
    hint: oauthProbes
      ? interpretProbes(
          envSnapshot.mpesaEnvResolved,
          oauthProbes,
          envSnapshot.vars.MPESA_CONSUMER_KEY.prefix,
        )
      : "Missing consumer key or secret on server.",
  };
}

function interpretProbes(
  configuredEnv: MpesaEnvironment,
  probes: Awaited<ReturnType<typeof probeMpesaOAuthBoth>>,
  keyPrefix: string,
): string {
  const sandbox = probes.find((p) => p.label === "sandbox");
  const production = probes.find((p) => p.label === "production");

  if (sandbox?.ok && !production?.ok && configuredEnv === "production") {
    return "Keys work on SANDBOX but not production — use MPESA_ENV=sandbox for test keys, or Go Live production keys for live payments.";
  }
  if (production?.ok && !sandbox?.ok && configuredEnv === "sandbox") {
    return "Keys work on PRODUCTION but MPESA_ENV=sandbox — set MPESA_ENV=production and redeploy.";
  }
  if (!sandbox?.ok && !production?.ok && sandbox?.status === 400) {
    return (
      `Safaricom rejected Consumer Key/Secret (HTTP 400). Key on server starts with "${keyPrefix}". ` +
      "Create a new sandbox app on Daraja or paste the pair that works in Daraja → My Apps, then redeploy."
    );
  }
  if (sandbox?.ok && production?.ok && configuredEnv === "production") {
    return "OAuth works on production. If STK fails with 'Merchant does not exist', check MPESA_SHORTCODE/MPESA_HEAD_OFFICE and that Lipa na M-Pesa Online is enabled for your till.";
  }
  if (sandbox?.ok && configuredEnv === "sandbox") {
    return "OAuth works on sandbox with these server credentials. If STK fails, check shortcode/passkey/callback.";
  }
  return "See oauthProbes in this debug object and Vercel function logs [mpesa].";
}
