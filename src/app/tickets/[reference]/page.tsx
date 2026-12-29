import type { Metadata } from "next";
import { PublicHeader } from "@/components/PublicHeader";
import { Ticket } from "./ticket";

export const metadata: Metadata = { title: "Your ticket", robots: { index: false } };

export default async function TicketPage({ params }: PageProps<"/tickets/[reference]">) {
  const { reference } = await params;
  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 pb-16">
        <h1 className="font-display text-3xl font-extrabold">Your ticket</h1>
        <Ticket reference={reference} />
      </main>
    </>
  );
}
