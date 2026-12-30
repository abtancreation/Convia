import type { FormEvent } from "react";
import type { useCheckout } from "@/hooks/useCheckout";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { Attendee, ConviaEvent } from "@/types";
import { askEverything, AttendeeFields, readAttendee } from "./AttendeeFields";
import { OrderBanner } from "./OrderBanner";
import { OrderLinesList } from "./OrderLinesList";
import { panel, yellowPill } from "./styles";

type Props = {
  event: ConviaEvent;
  checkout: ReturnType<typeof useCheckout>;
  pending: boolean;
  onNext: (attendees: Attendee[]) => void;
};

/** The two email boxes must match before the form can be sent. */
function checkEmails(event: FormEvent<HTMLFormElement>) {
  const [, index] = (event.target as HTMLInputElement).name?.split("-") ?? [];
  if (!index) return;
  const field = (name: string) => event.currentTarget.elements.namedItem(`${name}-${index}`) as HTMLInputElement;
  const same = field("email").value.trim().toLowerCase() === field("confirm").value.trim().toLowerCase();
  field("confirm").setCustomValidity(same ? "" : "The two email addresses don’t match.");
}

export function DetailsStep({ event, checkout, pending, onNext }: Props) {
  const { dispatch, tier, quantity, lines, attendees } = checkout;
  const ask = event.registration ?? askEverything;
  // Some organizers want everyone's own details, so then there is nothing to switch on or off.
  const each = ask.detailsFrom === "each" && quantity > 1;
  const assignTickets = checkout.assignTickets || each;
  /** Friends only give their name and email, unless the organizer wants everyone's answers. */
  const askFriend = ask.detailsFrom === "each" || !event.registration ? ask : { ...ask, collectPhone: false, collectGender: false, questions: [] };
  const people = assignTickets ? quantity : 1;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    onNext(Array.from({ length: people }, (_, i) => readAttendee(data, i, i ? askFriend : ask)));
  }

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[42.25rem_33.6875rem] lg:items-start lg:justify-between">
      <form id="details" onSubmit={submit} onInput={checkEmails}>
        <h2 className="text-[2rem] leading-none font-bold">Your details</h2>
        <p className="mt-2 mb-6 text-base leading-none font-light lg:mb-10">Enter your information</p>
        <AttendeeFields index={0} value={attendees[0]} ask={ask} />

        {quantity > 1 && (
          <div className="mt-10">
            {each ? <p className="relative z-10 rounded-2xl bg-black px-6 py-7 text-xl leading-tight font-bold">The organizer needs each person’s details</p> : <label className="relative z-10 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-black px-6 py-7 text-xl leading-none font-bold md:text-2xl md:leading-none">
              Assign each of your {quantity} tickets
              <input
                type="checkbox"
                role="switch"
                checked={assignTickets}
                onChange={(e) => dispatch(checkoutActions.assignToggled(e.target.checked))}
                className="peer sr-only"
              />
              <span aria-hidden className="relative h-6 w-[3.375rem] shrink-0 rounded-full bg-white/50 transition peer-checked:bg-yellow peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 after:absolute after:top-[0.1875rem] after:left-[0.1875rem] after:size-[1.125rem] after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-[1.875rem] peer-checked:after:bg-black" />
            </label>}
            {assignTickets && (
              <div className="-mt-4 divide-y divide-white/10 rounded-2xl bg-[#181818] pt-4">
                {Array.from({ length: quantity - 1 }, (_, i) => (
                  <fieldset key={i} className="p-6">
                    <legend className="float-left mb-6 w-full text-2xl leading-none font-bold">Attendee {i + 2}</legend>
                    <div className="clear-both"><AttendeeFields index={i + 1} value={attendees[i + 1]} ask={askFriend} /></div>
                  </fieldset>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      <div className="flex flex-col gap-6">
        <div className="hidden lg:block"><OrderBanner event={event} title="summary" /></div>
        <section aria-label="Order summary" className={panel}>
          <OrderLinesList title={event.title} tierName={tier.name} quantity={quantity} lines={lines} />
          <button type="submit" form="details" disabled={pending} className={`${yellowPill} mt-8 cursor-pointer md:mt-10`}>
            {pending ? "Please wait…" : lines.total === 0 ? "Complete registration" : "Checkout"}
          </button>
        </section>
      </div>
    </div>
  );
}
