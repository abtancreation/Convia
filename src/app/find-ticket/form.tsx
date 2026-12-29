"use client";

import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui/Field";
import { sendMyTickets } from "@/services/ticketService";

export function FindTicketForm() {
  return (
    <>
      <ActionForm submitLabel="Send my tickets" kind="yellow" action={(d) => sendMyTickets(String(d.get("email")))}>
        <Field label="Email" name="email" type="email" autoComplete="email" />
      </ActionForm>
      <Link href="/events" className="text-center text-sm font-semibold">Browse events</Link>
    </>
  );
}
