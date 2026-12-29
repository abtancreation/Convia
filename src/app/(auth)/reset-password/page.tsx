import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "../forms";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <AuthShell title="Set a new password" intro="Use at least 8 characters.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
