import { getAuthSecret, SESSION_MAX_AGE } from "@/lib/auth/config";
import type { SessionPayload, SessionUser } from "@/lib/auth/types";

const encoder = new TextEncoder();

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function base64UrlToBuffer(value: string) {
  return Buffer.from(value, "base64url");
}

async function importHmacKey() {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getAuthSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signBody(body: string) {
  const key = await importHmacKey();
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return Buffer.from(signature).toString("base64url");
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const payload: SessionPayload = {
    ...user,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = await signBody(body);
  return `${body}.${signature}`;
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  try {
    const key = await importHmacKey();
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBuffer(signature),
      encoder.encode(body),
    );
    if (!valid) return null;

    const payload = JSON.parse(base64UrlDecode(body)) as SessionPayload;
    if (!payload?.id || !payload.email || !payload.name || !payload.exp) return null;
    if (payload.exp < Date.now()) return null;

    return { id: payload.id, email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}
