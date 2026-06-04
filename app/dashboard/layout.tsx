import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./dashboard.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Dashboard | Pass Trades",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className={`dash-route ${inter.variable}`}>{children}</div>;
}
