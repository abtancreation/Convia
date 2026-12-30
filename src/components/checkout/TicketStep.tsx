import { Add, Minus } from "iconsax-reactjs";
import Link from "next/link";
import type { useCheckout } from "@/hooks/useCheckout";
import { formatNaira } from "@/lib/money";
import { formatLongDate } from "@/lib/dates";
import { maxQuantity, type SaleState } from "@/lib/sales";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { ConviaEvent } from "@/types";
import { pill, yellowPill } from "./styles";

const card = "rounded-3xl bg-black p-6 lg:rounded-2xl";
const browse = <Link href="/events" className="mt-8 block text-center font-medium hover:underline">Browse other events</Link>;

type Props = { event: ConviaEvent; state: SaleState | null; checkout: ReturnType<typeof useCheckout>; onNext: () => void };

export function TicketStep({ event, state, checkout, onNext }: Props) {
  const { dispatch, tier, quantity, lines } = checkout;

  if (!state) return <div aria-busy="true" aria-label="Loading tickets" className="h-[35.375rem] animate-pulse rounded-3xl bg-black lg:rounded-2xl" />;

  if (state === "ended") {
    return (
      <div className={card}>
        <h2 className="text-2xl leading-none font-medium">Ticket sales have ended</h2>
        <p className="mt-4 font-light text-white/70">
          Sales closed on {formatLongDate(event.salesEndAt)}. If you already bought a ticket, you can have it sent to you again.
        </p>
        <Link href="/find-ticket" className={`${pill} mt-8 bg-white text-black hover:bg-white/90`}>Find my ticket</Link>
        {browse}
      </div>
    );
  }

  const free = tier.price === 0;
  const stepButton = "flex size-9 cursor-pointer items-center justify-center rounded disabled:cursor-not-allowed disabled:opacity-30";

  return (
    <div className={card}>
      <h2 className="border-b border-[#d8d8d8] pb-6 text-2xl leading-none font-medium">{free ? "Select Ticket" : "Select Ticket Tier"}</h2>
      <ul className="mt-6 flex flex-col gap-4">
        {event.tiers.map((option) => {
          const available = option.remaining > 0;
          const selected = available && option.id === tier.id;
          return (
            <li key={option.id}>
              <button
                type="button"
                disabled={!available}
                aria-pressed={selected}
                onClick={() => dispatch(checkoutActions.tierSelected(option.id))}
                className={`flex h-19 w-full items-center justify-between rounded-lg px-6 text-left transition ${selected ? "bg-cream text-black" : "bg-surface text-white/60 enabled:cursor-pointer enabled:hover:bg-[#242424]"}`}
              >
                <span className="text-xl leading-none">{option.name}</span>
                <span className={`text-[1.75rem] leading-none ${selected ? "font-extrabold text-[#645116]" : "font-medium"} ${available ? "" : "text-xl"}`}>
                  {available ? formatNaira(option.price) : "Sold out"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {state === "sold_out" ? (
        <>
          <button type="button" disabled className={`${pill} mt-8`}>Sold out</button>
          {browse}
        </>
      ) : (
        <>
          {free ? (
            <p className="mt-4 text-sm text-white/60">1 ticket per person. No payment needed.</p>
          ) : (
            <div className="mt-10 flex items-center justify-between">
              <div className="flex h-[2.875rem] items-center gap-2 rounded-lg border border-[#454545] bg-surface px-2">
                <button type="button" aria-label="Fewer tickets" disabled={quantity <= 1} className={stepButton} onClick={() => dispatch(checkoutActions.quantityChanged(quantity - 1))}>
                  <Minus size="1.25rem" />
                </button>
                <span aria-live="polite" className="min-w-5 text-center text-xl leading-none font-medium">{quantity}</span>
                <button type="button" aria-label="More tickets" disabled={quantity >= maxQuantity(tier)} className={stepButton} onClick={() => dispatch(checkoutActions.quantityChanged(quantity + 1))}>
                  <Add size="1.25rem" />
                </button>
              </div>
              <p className="flex flex-col items-end gap-1">
                <span className="text-sm leading-none text-[#a0a0a0]">Total</span>
                <strong className="text-[1.75rem] leading-none font-bold">{formatNaira(lines.subtotal)}</strong>
              </p>
            </div>
          )}
          <button type="button" className={`${yellowPill} mt-8 cursor-pointer lg:mt-10`} onClick={onNext}>
            {free ? "Register for free" : `Get Tickets Now • ${formatNaira(lines.subtotal)}`}
          </button>
        </>
      )}
    </div>
  );
}
