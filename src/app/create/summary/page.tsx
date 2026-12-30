import type { Metadata } from "next";
import { EventSummary } from "@/components/create/EventSummary";

export const metadata: Metadata = { title: "Event summary" };

export default function SummaryPage() {
  return <EventSummary />;
}
