import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { readNext } from "@/lib/next";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; problem?: string }> }) {
  const { next, problem } = await searchParams;
  return (
    <AuthShell title="Welcome back" art="welcome" intro="Log in to continue your Convia workspace" picture="right">
      <LoginForm then={readNext({ next })} problem={problem} />
    </AuthShell>
  );
}
