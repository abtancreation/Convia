import type { Metadata } from "next";
import { TeamPage } from "@/components/workspace/TeamPage";

export const metadata: Metadata = { title: "Team" };

export default async function Page({ searchParams }: { searchParams: Promise<{ of?: string }> }) {
  const { of } = await searchParams;
  return <TeamPage key={of} team={of} />;
}
