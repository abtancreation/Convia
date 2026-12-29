import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Checkout } from "@/components/checkout/Checkout";
import { PublicHeader } from "@/components/PublicHeader";
import { getEvent } from "@/services/eventService";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: PageProps<"/events/[slug]/checkout">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();

  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 pb-16">
        <Link href={`/events/${event.slug}`} className="text-sm">← Back</Link>
        <h1 className="text-2xl font-bold">{event.title}</h1>
        <Checkout event={event} />
      </main>
    </>
  );
}
