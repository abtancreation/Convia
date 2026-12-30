import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { live } from "@/lib/live";
import { ForgotPasswordForm, ResetPasswordForm } from "../forms";

export const metadata: Metadata = { title: "New password", referrer: "no-referrer", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { key } = await searchParams;
  return (
    <AuthShell title="Set a new password" intro="Use at least 8 characters.">
      {live && typeof key !== "string" ? <ForgotPasswordForm /> : <ResetPasswordForm resetKey={String(key)} />}
    </AuthShell>
  );
}
