import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

// Vercel provides the production domain, so no variable is needed there.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Convia — Bring people together", template: "%s · Convia" },
  description: "Create events, sell tickets and check guests in.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
