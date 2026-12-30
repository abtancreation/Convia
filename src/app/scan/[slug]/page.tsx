import type { Metadata } from "next";
import { Suspense } from "react";
import { Scanner } from "@/components/scan/Scanner";

export const metadata: Metadata = { title: "Scan tickets", robots: { index: false } };

export default async function ScanPage({ params }: PageProps<"/scan/[slug]">) {
  const { slug } = await params;
  return (
    <Suspense>
      <Scanner slug={slug} />
    </Suspense>
  );
}
