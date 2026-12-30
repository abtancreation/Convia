import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const publish = (await searchParams).next === "publish";
  return (
    <AuthShell title="Welcome back" art="welcome" intro="Log in to continue your Convia workspace" picture="right">
      <LoginForm publish={publish} />
    </AuthShell>
  );
}
