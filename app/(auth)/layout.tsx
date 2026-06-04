import Link from "next/link";
import type { Metadata } from "next";
import { LogoMark, LogoText } from "@/components/home/Logo";
import "./auth.css";

export const metadata: Metadata = {
  title: "Account | Pass Trades",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="auth-page"
      style={
        {
          "--bg": "#040810",
          "--bg2": "#080e1e",
          "--bg3": "#0d1528",
          "--gold": "#f5c542",
          "--gold2": "#e0a800",
          "--text": "#e8edf8",
          "--muted": "#6b7a99",
          "--border": "rgba(245,197,66,0.15)",
          "--glow": "rgba(245,197,66,0.35)",
          "--font-hd":
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          "--font-bd":
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        } as React.CSSProperties
      }
    >
      <div className="auth-card">
        <Link href="/" className="auth-logo">
          <LogoMark size={48} />
          <LogoText />
        </Link>
        {children}
      </div>
      <p className="auth-back">
        <Link href="/">← Back to home</Link>
      </p>
    </div>
  );
}
