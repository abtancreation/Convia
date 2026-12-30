"use client";

import { goTo } from "@/components/brand/PageCurtain";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EventCover } from "@/components/ticketing/EventCover";
import { TopRow } from "@/components/ticketing/TopRow";
import { useCheckout } from "@/hooks/useCheckout";
import { useGuestList } from "@/hooks/useGuestList";
import { useSaleState } from "@/hooks/useSaleState";
import { createOrder } from "@/services/orderService";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { Attendee, ConviaEvent, OrderStatus } from "@/types";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";
import { Stepper, type Step } from "./Stepper";
import { TicketStep } from "./TicketStep";

export function Checkout({ event }: { event: ConviaEvent }) {
  const router = useRouter();
  const checkout = useCheckout(event);
  const { dispatch, tier, quantity, lines, coupon, ticketsChosen, attendees } = checkout;
  const state = useSaleState(event);
  const [pending, setPending] = useState(false);
  const addToGuestList = useGuestList();

  // The step lives in the address, so the phone's back button goes back one step.
  // A step whose earlier answers are missing falls back to the last one that works.
  const asked = useSearchParams().get("step");
  const href = (step: Step) => `/events/${event.slug}/checkout${step === "tickets" ? "" : `?step=${step}`}`;
  const free = tier.price === 0;
  let step: Step = "tickets";
  if (state === "open" && ticketsChosen) {
    if (asked === "payment" && attendees.length > 0 && !free) step = "payment";
    else if (asked) step = "details";
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  async function placeOrder(people: Attendee[], status: OrderStatus) {
    setPending(true);
    try {
      const { reference, payAt, order } = await createOrder({ ...lines, eventSlug: event.slug, tierId: tier.id, tierName: tier.name, quantity, attendees: people, coupon, status });
      if (payAt) {
        // Paystack's own page takes the payment, then sends the buyer back to their ticket.
        window.location.assign(payAt);
        return;
      }
      if (order && status === "paid") addToGuestList(order);
      if (status !== "failed") dispatch(checkoutActions.completed());
      goTo(`/tickets/${reference}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t place your order. Try again.");
      setPending(false);
    }
  }

  function saveDetails(people: Attendee[]) {
    dispatch(checkoutActions.attendeesSaved(people));
    if (free) void placeOrder(people, "paid");
    else router.push(href("payment"));
  }

  const back = { tickets: `/events/${event.slug}`, details: href("tickets"), payment: href("details") }[step];

  return (
    <div className="pt-6 lg:pt-[6.625rem]">
      <TopRow city={event.city} back={{ href: back, label: "Back" }} />
      {/* Free, sold out and ended events have nothing to pay, so no payment steps. */}
      {!free && (state === null || state === "open") && <div className="mt-6 lg:mt-10"><Stepper step={step} /></div>}

      <div className="mt-6 md:mt-10 lg:mt-20">
        {step === "tickets" && (
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[33.6875rem_42.3125rem] lg:items-start lg:justify-between">
            <div className="flex items-center gap-4 lg:block">
              <EventCover event={event} sizes="(min-width: 1024px) 32vw, 88px" className="w-22 shrink-0 rounded-lg lg:w-full lg:rounded-3xl" />
              <h1 className="text-2xl leading-none font-bold lg:mt-6 lg:text-5xl lg:leading-none">{event.title}</h1>
            </div>
            <TicketStep event={event} state={state} checkout={checkout} onNext={() => { dispatch(checkoutActions.ticketsConfirmed()); router.push(href("details")); }} />
          </div>
        )}
        {step !== "tickets" && <h1 className="sr-only">Checkout: {event.title}</h1>}
        {step === "details" && <DetailsStep event={event} checkout={checkout} pending={pending} onNext={saveDetails} />}
        {step === "payment" && <PaymentStep event={event} checkout={checkout} pending={pending} onPay={(status) => placeOrder(attendees, status)} />}
      </div>
    </div>
  );
}
