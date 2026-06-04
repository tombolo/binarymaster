import type { SessionUser } from "@/lib/auth/types";

export type HardcodedUser = SessionUser & {
  password: string;
};

/**
 * Temporary demo accounts — replace with MongoDB-backed auth later.
 */
export const HARDCODED_USERS: HardcodedUser[] = [
  {
    id: "demo-trader",
    email: "demo@passtrades.com",
    name: "Demo Trader",
    password: "demo1234",
  },
  {
    id: "admin",
    email: "admin@passtrades.com",
    name: "Admin",
    password: "admin1234",
  },
];

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function findHardcodedUser(email: string): HardcodedUser | null {
  const normalized = normalizeEmail(email);
  return HARDCODED_USERS.find((user) => user.email === normalized) ?? null;
}

export function authenticateHardcodedUser(
  email: string,
  password: string,
): SessionUser | null {
  const user = findHardcodedUser(email);
  if (!user || user.password !== password.trim()) return null;
  return { id: user.id, email: user.email, name: user.name };
}
