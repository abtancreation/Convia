import type { Metadata } from "next";
import { PublishedPreview } from "@/components/create/Published";
import { TicketingPage } from "@/components/ticketing/TicketingPage";

export const metadata: Metadata = { title: "Event preview", robots: { index: false } };

export default function PreviewPage() {
  return (
    <TicketingPage>
      <PublishedPreview />
    </TicketingPage>
  );
}
