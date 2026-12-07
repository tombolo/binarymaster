import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import {
  BRAND_DOMAIN,
  BRAND_NAME,
  BRAND_TAGLINE,
  getBrandDescription,
  getBrandSiteUrl,
} from "@/lib/brand";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(getBrandSiteUrl()),
  title: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
  description: getBrandDescription(),
  openGraph: {
    title: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
    description: getBrandDescription(),
    url: `https://${BRAND_DOMAIN}`,
    siteName: BRAND_NAME,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full antialiased ${inter.variable}`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
