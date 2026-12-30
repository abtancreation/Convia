import type { Metadata } from "next";
import { EventPreview } from "@/components/create/Published";
import { TicketingPage } from "@/components/ticketing/TicketingPage";

export const metadata: Metadata = { title: "Event preview", robots: { index: false } };

export default async function PreviewPage({ params }: PageProps<"/preview/[slug]">) {
  return (
    <TicketingPage>
      <EventPreview slug={(await params).slug} />
    </TicketingPage>
  );
}
