import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatCardTime, formatLongDate } from "@/lib/dates";
import type { ConviaEvent, Order } from "@/types";

type Props = {
  event: ConviaEvent;
  order: Order;
  index: number;
  /** The saved picture always shows the artwork; on the page only phones do. */
  download?: boolean;
  action?: ReactNode;
};

/** The white ticket. Every size follows its own width, so the page and the saved picture match. */
export function TicketStub({ event, order, index, download = false, action }: Props) {
  const attendee = order.attendees[index] ?? order.attendees[0];
  const ticket = order.tickets?.[index];
  const ticketId = ticket?.id ?? `${order.reference}-${index + 1}`;
  const image = event.wideBanner ?? event.cover ?? event.poster;
  const rows: [string, ReactNode][] = [
    ["Date", formatLongDate(event.startsAt)],
    ["Time", `${formatCardTime(event.startsAt)}${event.endLabel ? ` – ${event.endLabel}` : ""}`],
    ["Venue", event.venue],
    ["Attendee", <>{attendee.firstName} {attendee.lastName}<br />{attendee.email}</>],
    ["Ticket", <><span className="uppercase">{order.tierName}</span>{order.quantity > 1 && ` · ${index + 1} of ${order.quantity}`}<br />Ticket ID: <strong className="font-semibold">{ticketId}</strong></>],
  ];
  const small = "text-[max(11px,3cqw)] leading-[1.15]";

  return (
    <article className="@container text-black">
      <div className="rounded-t-[6cqw] bg-white px-[8cqw] pt-[8cqw] pb-[7cqw]">
        <div className="flex items-center justify-between">
          <Image src="/events/logo-purple.svg" alt="Convia" width={189} height={57} unoptimized loading="eager" className="h-auto w-[26.6cqw]" />
          {action}
        </div>
        {image && (
          <div className={`relative mt-[6cqw] aspect-[264/117] overflow-hidden rounded-[4cqw] ${download ? "" : "lg:hidden"}`}>
            <Image src={image} alt="" fill unoptimized loading="eager" className={`object-cover ${event.wideBanner ? "object-[62%_50%]" : ""}`} />
          </div>
        )}
        <h2 className={`mt-[4cqw] text-[5cqw] leading-none font-bold ${download ? "" : "lg:mt-[8cqw]"}`}>{event.title}</h2>
        {event.subtitle && <p className={`mt-[1.7cqw] font-light ${small}`}>{event.subtitle}</p>}
        <dl className={`mt-[6cqw] divide-y divide-[#d8d8d8] font-light ${small}`}>
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-[6cqw] py-[3cqw]">
              <dt>{label}</dt>
              <dd className="min-w-0 text-right font-normal break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {/* The two notches are cut out, so the page's colours show through. */}
      <div className="-mt-px bg-white py-[2cqw] [mask-composite:intersect] [mask-image:radial-gradient(circle_7.5cqw_at_0_50%,transparent_98%,black),radial-gradient(circle_7.5cqw_at_100%_50%,transparent_98%,black)]">
        <div className="flex items-center justify-center gap-[5.4cqw]">
          <QRCodeSVG value={ticket?.qr ?? ticketId} title={`QR code for ticket ${ticketId}`} className="size-[30cqw]" />
          <div className={`w-[30cqw] font-light ${small}`}>
            <p>Scan this QR code at the entrance.</p>
            <p className="mt-[4cqw] text-[3.75cqw] leading-none font-medium break-words">ORDER<br />#{order.reference}</p>
            <p className="mt-[4cqw] text-[max(10px,2.5cqw)]">Purchased:</p>
            <p>{formatLongDate(order.purchasedAt)}</p>
          </div>
        </div>
      </div>
      <div className="-mt-px rounded-b-[6cqw] bg-white px-[8cqw] pt-[4cqw] pb-[5cqw]">
        <div className={`justify-between text-[2.5cqw] font-light text-[#6b6b6b] ${download ? "hidden" : "hidden lg:flex"}`}>
          <p>Your event. Your experience.</p>
          <Link href="/terms" className="hover:underline">Terms &amp; Conditions</Link>
        </div>
      </div>
    </article>
  );
}
