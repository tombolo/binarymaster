import type { Metadata } from "next";

import { BRAND_NAME } from "@/lib/brand";

import "./admin.css";

export const metadata: Metadata = {
  title: `Admin | ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell">
      <div className="admin-grid-bg" aria-hidden />
      <div className="admin-glow admin-glow--left" aria-hidden />
      <div className="admin-glow admin-glow--right" aria-hidden />
      {children}
    </div>
  );
}
