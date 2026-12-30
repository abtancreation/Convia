import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { readNext } from "@/lib/next";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Sign up" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; plan?: string }> }) {
  const then = readNext(await searchParams);
  return (
    <AuthShell title="Almost there" art="almost" intro={then === "plan" ? "Create your Convia account first. Then you can pay for Pro." : "Create a free Convia account to publish your event and manage everything from one place."} wash="wash-night" picture="left">
      <SignupForm then={then} />
    </AuthShell>
  );
}
