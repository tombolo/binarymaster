import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { TradeApp } from "@/components/trade/TradeApp";
import { getSessionUser } from "@/lib/auth/session";
import { parseDashTheme, THEME_COOKIE } from "@/lib/trade/theme-preference";

export default async function TradePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const initialTheme = parseDashTheme(cookieStore.get(THEME_COOKIE)?.value);

  return <TradeApp user={user} initialTheme={initialTheme} />;
}
