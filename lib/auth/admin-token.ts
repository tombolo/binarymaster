import { ADMIN_SESSION_MAX_AGE } from "@/lib/auth/admin-config";
import { getAuthSecret } from "@/lib/auth/config";
import type { AdminSessionPayload, AdminSessionUser } from "@/lib/auth/admin-types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64UrlEncode(value: string) {
  return bytesToBase64Url(encoder.encode(value));
}

function base64UrlDecode(value: string) {
  return decoder.decode(base64UrlToBytes(value));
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
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function createAdminSessionToken(user: AdminSessionUser): Promise<string> {
  const payload: AdminSessionPayload = {
    ...user,
    exp: Date.now() + ADMIN_SESSION_MAX_AGE * 1000,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = await signBody(body);
  return `${body}.${signature}`;
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionUser | null> {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  try {
    const key = await importHmacKey();
    const sigBytes = Uint8Array.from(base64UrlToBytes(signature));
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(body));
    if (!valid) return null;

    const payload = JSON.parse(base64UrlDecode(body)) as AdminSessionPayload;
    if (payload?.kind !== "admin" || !payload.email || !payload.name || !payload.exp) {
      return null;
    }
    if (payload.exp < Date.now()) return null;

    return { kind: "admin", email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}
