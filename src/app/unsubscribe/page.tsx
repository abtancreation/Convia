import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { Unsubscribe } from "./form";

export const metadata: Metadata = { title: "Stop invites", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k } = await searchParams;
  return (
    <AuthShell title="Stop invites" intro="You’ll still get emails about tickets you have.">
      <Unsubscribe inviteKey={typeof k === "string" ? k : ""} />
    </AuthShell>
  );
}
