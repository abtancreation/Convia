import type { Metadata } from "next";
import { Tickets } from "@/components/workspace/Tickets";

export const metadata: Metadata = { title: "Tickets" };

export default function TicketsPage() {
  return <Tickets />;
}
