import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { ForgotPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <AuthShell title="Forgot password?" intro="Enter your email and we’ll send you a reset link.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
