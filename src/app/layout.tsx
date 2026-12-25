import type { Metadata } from "next";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: "GrowthPilot | AI growth agent for websites and Shopify stores",
  description: "Audits why a store gets no traffic, plans the searches buyers type, finds people asking for what you sell and businesses that could stock it, and drafts replies you approve.",
  openGraph: { title: "GrowthPilot: find the customers your store is missing", description: "An AI agent team that audits your store, finds buyers asking for what you sell, and drafts the replies. You approve every word.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
