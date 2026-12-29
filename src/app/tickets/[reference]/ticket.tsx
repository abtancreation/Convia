"use client";

import Link from "next/link";
import { button } from "@/components/ui/button";
import { useAppSelector } from "@/hooks/store";
import { formatNaira } from "@/lib/money";

export function Ticket({ reference }: { reference: string }) {
  const order = useAppSelector((state) => state.checkout.order);

  if (!order || order.reference !== reference) {
    return (
      <div className="flex flex-col gap-8 rounded-3xl bg-black p-6 ring-1 ring-white/10">
        <p>We can’t show this ticket here. Ask for it by email.</p>
        <Link href="/find-ticket" className={button("yellow")}>Find my ticket</Link>
      </div>
    );
  }

  const rows = [
    ["Attendee", order.attendee.name],
    ["Email", order.attendee.email],
    ["Ticket", `${order.quantity} × ${order.tierName}`],
    ["Total", formatNaira(order.total)],
    ["Order", order.reference],
  ];

  return (
    <article className="flex flex-col gap-4 rounded-3xl bg-white p-6 text-black">
      <p className="rounded-lg bg-yellow-tint px-3 py-2 text-sm text-yellow-deep">Sample ticket — no payment was taken.</p>
      <dl className="flex flex-col divide-y divide-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid h-40 w-40 place-items-center self-center rounded-xl border-2 border-dashed border-line text-sm text-muted">QR code</div>
    </article>
  );
}
