"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { toast } from "sonner";
import { button } from "@/components/ui/button";
import { Field } from "@/components/ui/Field";
import { useCheckout } from "@/hooks/useCheckout";
import { formatNaira } from "@/lib/money";
import { getSaleState, maxQuantity } from "@/lib/sales";
import { createOrder } from "@/services/orderService";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { ConviaEvent } from "@/types";

const card = "flex flex-col gap-8 rounded-3xl bg-black p-6 ring-1 ring-white/10";
const subscribe = () => () => {};

export function Checkout({ event }: { event: ConviaEvent }) {
  const router = useRouter();
  const { dispatch, step, attendee, tier, quantity, total } = useCheckout(event);
  const [pending, setPending] = useState(false);
  // Read the clock in the browser, so a page built earlier can't show stale sales.
  const state = useSyncExternalStore(subscribe, () => getSaleState(event, new Date()), () => null);

  if (!state) return <div className="h-64 animate-pulse rounded-3xl bg-white/10" />;

  if (state !== "open") {
    return (
      <div className={card}>
        <div>
          <h2 className="text-xl font-bold">{state === "ended" ? "Ticket sales have ended" : "Sold out"}</h2>
          <p className="mt-2 text-sm text-white/70">
            {state === "ended" ? "If you already bought a ticket, you can have it sent to you again." : "Every ticket for this event has gone."}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {state === "ended" && <Link href="/find-ticket" className={button("light")}>Find my ticket</Link>}
          <Link href="/events" className={button("text")}>Browse other events</Link>
        </div>
      </div>
    );
  }

  async function placeOrder() {
    setPending(true);
    try {
      const order = await createOrder({ eventSlug: event.slug, tierName: tier.name, quantity, total, attendee });
      dispatch(checkoutActions.orderPlaced(order));
      router.push(`/tickets/${order.reference}`);
    } catch {
      toast.error("We couldn’t place your order. Try again.");
      setPending(false);
    }
  }

  function saveDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (key: string) => String(data.get(key) ?? "").trim();
    dispatch(checkoutActions.attendeeSaved({ name: read("name"), email: read("email"), phone: read("phone") }));
    dispatch(checkoutActions.stepChanged("payment"));
  }

  if (step === "details") {
    return (
      <form onSubmit={saveDetails} className={card}>
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">Your details</h2>
          <Field label="Full name" name="name" autoComplete="name" defaultValue={attendee.name} />
          <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={attendee.email} />
          <Field label="Phone number" name="phone" type="tel" autoComplete="tel" defaultValue={attendee.phone} />
        </div>
        <div className="flex flex-col gap-2">
          <button type="submit" className={button("yellow")}>Continue</button>
          <button type="button" className={button("text")} onClick={() => dispatch(checkoutActions.stepChanged("tickets"))}>Back</button>
        </div>
      </form>
    );
  }

  if (step === "payment") {
    return (
      <div className={card}>
        <div className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">{total === 0 ? "Confirm registration" : "Payment"}</h2>
          <p className="flex justify-between"><span>{quantity} × {tier.name}</span><span className="font-extrabold">{formatNaira(total)}</span></p>
          <p className="text-sm text-white/60">{attendee.name} · {attendee.email}</p>
          {total > 0 && <p className="text-sm text-yellow">Preview only: Paystack isn’t connected, so no money is taken.</p>}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" disabled={pending} className={button("yellow")} onClick={placeOrder}>
            {pending ? "Please wait…" : total === 0 ? "Register" : `Pay ${formatNaira(total)}`}
          </button>
          <button type="button" className={button("text")} onClick={() => dispatch(checkoutActions.stepChanged("details"))}>Back</button>
        </div>
      </div>
    );
  }

  return (
    <div className={card}>
      <div className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Select ticket tier</h2>
        {event.tiers.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={t.remaining <= 0}
            aria-pressed={t.id === tier.id}
            onClick={() => dispatch(checkoutActions.tierSelected(t.id))}
            className={`flex justify-between rounded-lg px-4 py-6 disabled:opacity-40 ${t.id === tier.id ? "bg-cream text-black" : "bg-surface text-white/60"}`}
          >
            <span>{t.name}</span>
            <span className="font-extrabold">{t.remaining > 0 ? formatNaira(t.price) : "Sold out"}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 rounded-lg border border-white/15 px-3 py-2">
          <button type="button" aria-label="Fewer tickets" disabled={quantity <= 1} className="px-2 disabled:opacity-30" onClick={() => dispatch(checkoutActions.quantityChanged(quantity - 1))}>−</button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" aria-label="More tickets" disabled={quantity >= maxQuantity(tier)} className="px-2 disabled:opacity-30" onClick={() => dispatch(checkoutActions.quantityChanged(quantity + 1))}>+</button>
        </div>
        <p className="text-right text-2xl font-extrabold">{formatNaira(total)}</p>
      </div>
      <button type="button" className={button("yellow")} onClick={() => dispatch(checkoutActions.stepChanged("details"))}>
        {total === 0 ? "Register for free" : "Get tickets now"}
      </button>
    </div>
  );
}
