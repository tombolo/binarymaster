import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | Pass Trades",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="dash-route">{children}</div>;
}
