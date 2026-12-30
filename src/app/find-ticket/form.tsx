"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { PreviewNote } from "@/components/PreviewNote";
import { Field } from "@/components/ui/Field";
import { sendMyTickets } from "@/services/ticketService";

const browse = <Link href="/events" className="text-center leading-none font-medium hover:underline">Browse events</Link>;

export function FindTicketForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <>
        <PreviewNote>Preview: no email was sent, because ticket emails aren’t connected yet.</PreviewNote>
        <div role="status">
          <h2 className="text-2xl leading-none font-medium">Check your email</h2>
          <p className="mt-4 font-light">
            If we find tickets for that email, they’ll arrive in a few minutes. Nothing yet? Check spam, or try the other email you might have used.
          </p>
        </div>
        <button type="button" onClick={() => setSent(false)} className="h-12 cursor-pointer rounded-full bg-white px-6 font-medium text-black transition hover:brightness-90">Try another email</button>
        {browse}
      </>
    );
  }
  return (
    <>
      <ActionForm submitLabel="Send my tickets" kind="yellow" action={async (data) => { await sendMyTickets(String(data.get("email")).trim()); setSent(true); }}>
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
      </ActionForm>
      {browse}
    </>
  );
}
