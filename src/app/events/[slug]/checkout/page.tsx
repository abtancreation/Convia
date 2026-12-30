import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Checkout } from "@/components/checkout/Checkout";
import { TicketingPage } from "@/components/ticketing/TicketingPage";
import { getEvent } from "@/services/eventService";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: PageProps<"/events/[slug]/checkout">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();

  return (
    <TicketingPage>
      <Suspense>
        <Checkout event={event} />
      </Suspense>
    </TicketingPage>
  );
}
