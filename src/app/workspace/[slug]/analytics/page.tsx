import type { Metadata } from "next";
import { Analytics } from "@/components/workspace/Analytics";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return <Analytics />;
}
