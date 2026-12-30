import type { NextConfig } from "next";

// The website uses the real backend only when all of it is there, so it is never half connected.
const keys = ["DATABASE_URL", "PAYSTACK_SECRET_KEY", "TICKET_SECRET", "RESEND_API_KEY", "MAIL_FROM"];

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BACKEND: keys.every((key) => process.env[key]) ? "on" : "",
    NEXT_PUBLIC_GOOGLE: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? "on" : "",
  },
  // The PDF ticket reads its fonts and pictures from here.
  outputFileTracingIncludes: { "/api/**": ["./assets/ticket/**"] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
