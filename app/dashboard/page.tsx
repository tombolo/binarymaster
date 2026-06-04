import { redirect } from "next/navigation";
import { DashboardApp } from "@/components/dashboard/DashboardApp";
import { getSessionUser } from "@/lib/auth/session";
import "./dashboard.css";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return <DashboardApp user={user} />;
}
