import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardApp } from "@/components/dashboard/DashboardApp";
import { getSessionUser } from "@/lib/auth/session";
import { parseDashTheme, THEME_COOKIE } from "@/lib/dashboard/theme-preference";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const initialTheme = parseDashTheme(cookieStore.get(THEME_COOKIE)?.value);

  return <DashboardApp user={user} initialTheme={initialTheme} />;
}
