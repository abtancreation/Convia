import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { FindTicketForm } from "./form";

export const metadata: Metadata = { title: "Find your ticket" };

export default function FindTicketPage() {
  return (
    <AuthShell title="Find your ticket" intro="Enter the email you bought with and we’ll send your tickets to it.">
      <FindTicketForm />
    </AuthShell>
  );
}
