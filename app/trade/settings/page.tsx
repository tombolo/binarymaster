import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountSettings } from "@/components/trade/AccountSettings";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Account settings | Pass Trades",
};

export default async function TradeSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return <AccountSettings user={user} />;
}
