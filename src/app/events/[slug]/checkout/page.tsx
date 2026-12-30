import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Checkout } from "@/components/checkout/Checkout";
import { TicketingPage } from "@/components/ticketing/TicketingPage";
import { getEvent } from "@/services/eventService";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: PageProps<"/events/[slug]/checkout">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();
  // Nothing to buy: the event page says why.
  if (event.sample || event.cancelled || !event.tiers.length) redirect(`/events/${event.slug}`);

  return (
    <TicketingPage>
      <Suspense>
        <Checkout event={event} />
      </Suspense>
    </TicketingPage>
  );
}
