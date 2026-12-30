import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAppSelector } from "@/hooks/store";
import type { useCheckout } from "@/hooks/useCheckout";
import { live } from "@/lib/live";
import { formatNaira } from "@/lib/money";
import { organizerDiscount } from "@/lib/workspace";
import { findCoupon } from "@/services/orderService";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { ConviaEvent, OrderStatus } from "@/types";
import { OrderBanner } from "./OrderBanner";
import { OrderLinesList } from "./OrderLinesList";
import { glassPill, inputBox, inputText, panel, yellowPill } from "./styles";

type Props = {
  event: ConviaEvent;
  checkout: ReturnType<typeof useCheckout>;
  pending: boolean;
  onPay: (result: OrderStatus) => void;
};

const outcomes: { result: OrderStatus; label: string }[] = [
  { result: "paid", label: "Payment goes through" },
  { result: "pending", label: "Payment takes a while" },
  { result: "failed", label: "Payment fails" },
];

export function PaymentStep({ event, checkout, pending, onPay }: Props) {
  const { dispatch, tier, quantity, lines, coupon } = checkout;
  const dialog = useRef<HTMLDialogElement>(null);
  const [checking, setChecking] = useState(false);
  const work = useAppSelector((state) => state.workspace.events.find((item) => item.event.slug === event.slug));

  async function applyCoupon(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("coupon"));
    setChecking(true);
    try {
      const found = (!live && work && organizerDiscount(work, code, tier.name, Date.now())) || (await findCoupon(code, event.slug, tier.id));
      dispatch(checkoutActions.couponApplied(found));
      toast.success(`${found.code} applied: ${found.percentOff}% off`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t check that code. Try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[44.25rem] flex-col gap-4 md:gap-6">
      <OrderBanner event={event} title="summary" />
      <section aria-label="Order summary" className={panel}>
        <OrderLinesList title={event.title} tierName={tier.name} quantity={quantity} lines={lines} />

        {coupon ? (
          <p className="mt-10 flex items-center justify-between rounded border border-white/15 px-4 py-4">
            <span><strong>{coupon.code}</strong> · {coupon.percentOff}% off</span>
            <button type="button" className="cursor-pointer font-medium underline" onClick={() => dispatch(checkoutActions.couponApplied(null))}>Remove</button>
          </p>
        ) : (
          <form onSubmit={applyCoupon} className="mt-10">
            <label htmlFor="coupon" className="text-base leading-none">Coupon Code</label>
            <div className="mt-2 flex gap-2">
              <span className={`${inputBox} min-w-0 flex-1`}>
                <input id="coupon" name="coupon" required autoComplete="off" placeholder="Enter Coupon Code" className={inputText} />
              </span>
              <button type="submit" disabled={checking} className="h-14 cursor-pointer rounded-lg border border-[#454545] bg-[#181818] px-6 text-lg font-medium transition hover:bg-[#242424] disabled:opacity-50 md:text-xl">Apply</button>
            </div>
          </form>
        )}

        <button type="button" disabled={pending} onClick={() => (live ? onPay("pending") : dialog.current?.showModal())} className={`${yellowPill} mt-8 cursor-pointer md:mt-10`}>
          {pending ? "Please wait…" : "Proceed to Payment"}
        </button>
      </section>

      {/* Stands in for Paystack's payment window until the backend is connected. */}
      <dialog ref={dialog} aria-labelledby="test-payment" className="m-auto w-[min(30rem,calc(100vw-3rem))] rounded-3xl bg-surface p-6 text-white backdrop:bg-black/70 md:p-10">
        <h2 id="test-payment" className="text-2xl leading-tight font-bold">Test payment</h2>
        <p className="mt-2 font-light text-white/80">
          Paystack isn’t connected yet, so no money is taken. Choose what should happen to this {formatNaira(lines.total)} payment.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          {outcomes.map(({ result, label }, i) => (
            <button key={result} type="button" className={`${i === 0 ? yellowPill : glassPill} cursor-pointer`} onClick={() => { dialog.current?.close(); onPay(result); }}>
              {label}
            </button>
          ))}
          <button type="button" className="mt-3 cursor-pointer font-medium hover:underline" onClick={() => dialog.current?.close()}>Cancel</button>
        </div>
      </dialog>
    </div>
  );
}
