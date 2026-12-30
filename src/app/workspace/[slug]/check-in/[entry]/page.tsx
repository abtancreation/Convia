import type { Metadata } from "next";
import { EntryDetail } from "@/components/workspace/CheckIn";

export const metadata: Metadata = { title: "Entry point" };

export default async function EntryPage({ params }: PageProps<"/workspace/[slug]/check-in/[entry]">) {
  return <EntryDetail entryId={(await params).entry} />;
}
