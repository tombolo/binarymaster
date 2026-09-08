import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { BRAND_NAME } from "@/lib/brand";

import "./trade.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: `Trade | ${BRAND_NAME}`,
};

export default function TradeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`dash-route ${inter.variable}`}>
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){try{var h=window.innerHeight;document.documentElement.style.setProperty('--dash-vh',h+'px');var m=window.matchMedia('(max-width:900px)');if(m.matches){document.body.classList.add('dash-page');}}catch(e){}})();`,
        }}
      />
      {children}
    </div>
  );
}
