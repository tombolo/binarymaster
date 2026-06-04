import type { Metadata } from "next";

import "./dashboard.css";

export const metadata: Metadata = {
  title: "Dashboard | Pass Trades",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="dash-route">{children}</div>;
}
