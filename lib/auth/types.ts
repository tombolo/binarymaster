export type StoredUser = {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  passwordHash: string;
  createdAt: string;
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  username?: string | null;
};

export type SessionPayload = SessionUser & {
  exp: number;
};
