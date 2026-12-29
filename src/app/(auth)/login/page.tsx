import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <AuthShell title="Welcome back" intro="Log in to continue your Convia workspace">
      <LoginForm />
    </AuthShell>
  );
}
