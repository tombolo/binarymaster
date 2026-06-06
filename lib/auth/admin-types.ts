export type AdminSessionUser = {
  kind: "admin";
  email: string;
  name: string;
};

export type AdminSessionPayload = AdminSessionUser & {
  exp: number;
};
