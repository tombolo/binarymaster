import { authenticateHardcodedUser } from "@/lib/auth/hardcoded-users";
import type { SessionUser } from "@/lib/auth/types";

export async function authenticateUser(
  email: string,
  password: string,
): Promise<SessionUser | null> {
  return authenticateHardcodedUser(email, password);
}

export async function createUser(_input: {
  name: string;
  email: string;
  password: string;
}): Promise<SessionUser> {
  throw new Error("Sign up is disabled until MongoDB is connected. Use a demo account to sign in.");
}
