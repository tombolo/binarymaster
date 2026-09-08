import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AccountSettings } from "@/components/trade/AccountSettings";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND_NAME } from "@/lib/brand";
import { parseDashTheme, THEME_COOKIE } from "@/lib/trade/theme-preference";

export const metadata: Metadata = {
  title: `Account settings | ${BRAND_NAME}`,
};

export default async function TradeSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const initialTheme = parseDashTheme(cookieStore.get(THEME_COOKIE)?.value);

  return <AccountSettings user={user} initialTheme={initialTheme} />;
}
