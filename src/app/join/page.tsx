import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { JoinTeam } from "./join";

// The address holds a private key, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Join a team", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key } = await searchParams;
  return (
    <AuthShell title="Join a team" intro="Help run events on Convia" picture="right">
      <JoinTeam inviteKey={typeof key === "string" ? key : ""} />
    </AuthShell>
  );
}
