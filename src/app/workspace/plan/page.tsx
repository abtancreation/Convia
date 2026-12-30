import type { Metadata } from "next";
import { PlanPage } from "@/components/workspace/PlanPage";

export const metadata: Metadata = { title: "Your plan" };

export default async function Page({ searchParams }: { searchParams: Promise<{ reference?: string }> }) {
  const { reference } = await searchParams;
  return <PlanPage reference={typeof reference === "string" ? reference : undefined} />;
}
