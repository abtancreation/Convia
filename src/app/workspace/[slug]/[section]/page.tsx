import { Setting2 } from "iconsax-reactjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Empty } from "@/components/workspace/ui";

/** Designed, but not built yet. Each one gets its own folder when it is. */
const coming: Record<string, string> = { analytics: "Analytics", payouts: "Payouts", settings: "Settings" };

export async function generateMetadata({ params }: PageProps<"/workspace/[slug]/[section]">): Promise<Metadata> {
  return { title: coming[(await params).section] ?? "Not found" };
}

export default async function SectionPage({ params }: PageProps<"/workspace/[slug]/[section]">) {
  const title = coming[(await params).section];
  if (!title) notFound();
  return (
    <>
      <h1 className="text-[1.75rem] leading-none font-medium">{title}</h1>
      <div className="mt-6 rounded-2xl bg-white"><Empty icon={<Setting2 size="1.75rem" />} title="This page is on the way" text="We’re building it next." /></div>
    </>
  );
}
