import type { Metadata } from "next";
import { DashboardApp } from "@/components/dashboard/DashboardApp";
import "./dashboard.css";

export const metadata: Metadata = {
  title: "Dashboard | Pass Trades",
  description: "Pass Trades trading dashboard",
};

export default function DashboardPage() {
  return <DashboardApp />;
}
