import type { ReactNode } from "react";
import { Cinzel, Inter } from "next/font/google";
import "./globals.css";

const display = Cinzel({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-display", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

const DESCRIPTION = "Type any spell. The Arbiter decides how real it becomes. A wizard duel where Claude is the judge.";

export const metadata = {
  metadataBase: new URL("https://builderday-pearl.vercel.app"),
  title: "Wizard Duel — Cast anything.",
  description: DESCRIPTION,
  openGraph: { title: "Wizard Duel — Cast anything.", description: DESCRIPTION, type: "website", siteName: "Wizard Duel" },
  twitter: { card: "summary_large_image", title: "Wizard Duel — Cast anything.", description: DESCRIPTION },
};

export const viewport = { themeColor: "#0b0820" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
