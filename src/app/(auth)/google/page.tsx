import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { AfterGoogle } from "../forms";

export const metadata: Metadata = { title: "Signing you in", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <AuthShell title="Signing you in" intro="This only takes a moment.">
      <AfterGoogle publish={(await searchParams).next === "publish"} />
    </AuthShell>
  );
}
