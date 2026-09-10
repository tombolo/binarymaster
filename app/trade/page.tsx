import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { TradeApp } from "@/components/trade/TradeApp";
import { getUserFlagsById } from "@/lib/auth/mongo-users";
import { getSessionUser } from "@/lib/auth/session";
import { parseDashTheme, THEME_COOKIE } from "@/lib/trade/theme-preference";

export default async function TradePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const initialTheme = parseDashTheme(cookieStore.get(THEME_COOKIE)?.value);
  const flags = await getUserFlagsById(user.id);

  return <TradeApp user={user} winRatePercent={flags.winRatePercent} initialTheme={initialTheme} />;
}
