import type { NextConfig } from "next";

// The website uses the real backend only when all of it is there, so it is never half connected.
const keys = ["DATABASE_URL", "PAYSTACK_SECRET_KEY", "PAYSTACK_WEBHOOK_SECRET", "TICKET_SECRET", "RESEND_API_KEY", "MAIL_FROM"];

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BACKEND: keys.every((key) => process.env[key]) ? "on" : "" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
