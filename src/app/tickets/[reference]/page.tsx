import type { Metadata } from "next";
import { TicketingPage } from "@/components/ticketing/TicketingPage";
import { OrderScreen } from "./order-screen";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function TicketPage({ params }: PageProps<"/tickets/[reference]">) {
  const { reference } = await params;
  return (
    <TicketingPage>
      <OrderScreen reference={reference} />
    </TicketingPage>
  );
}
