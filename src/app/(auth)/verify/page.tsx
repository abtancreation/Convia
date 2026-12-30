import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { VerifyForm } from "../forms";

export const metadata: Metadata = { title: "Verify email" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const publish = (await searchParams).next === "publish";
  return (
    <AuthShell title="Almost there" art="almost" intro="Create a free Convia account to publish your event and manage everything from one place." wash="wash-night" picture="right">
      <VerifyForm publish={publish} />
    </AuthShell>
  );
}
