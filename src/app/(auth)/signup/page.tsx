import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Sign up" };

export default function Page() {
  return (
    <AuthShell title="Create your account" intro="Start selling tickets for your events.">
      <SignupForm />
    </AuthShell>
  );
}
