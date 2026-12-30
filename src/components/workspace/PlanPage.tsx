"use client";

import { ArrowLeft2, TickCircle } from "iconsax-reactjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { formatLongDate } from "@/lib/dates";
import { live } from "@/lib/live";
import { PLAN_DAYS, planName, PRO_PRICE } from "@/lib/plans";
import { buyPro, readPlan, type PlanInfo } from "@/services/planService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { wideBrand, wideSoft } from "./ui";

const box = "flex-1 rounded-t-3xl bg-panel px-6 pt-6 pb-16 text-black lg:mx-20 lg:mb-14 lg:min-h-[56.8125rem] lg:flex-none lg:rounded-[2.5rem] lg:p-8";
const included = {
  free: ["One event at a time", "One ticket type", "One entry point", "QR tickets by email", "Sales totals", "Reminders and updates to buyers"],
  pro: ["Several events at the same time", "Several ticket types, like VIP and Early Bird", "Discount codes", "Guest invites by email, up to 300 new people a day", "Your own questions at checkout", "Sales charts, audience insights and reports", "Several entry points", "A team with roles", "Attendee list export", "Priority support"],
  business: ["Team access for chosen events", "Up to 1,000 new invites a day", "Dedicated support"],
};
const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;

function Points({ items }: { items: string[] }) {
  return <ul className="mt-5 flex flex-col gap-3 text-sm leading-tight">{items.map((item) => <li key={item} className="flex gap-2"><TickCircle size="1.125rem" variant="Bold" className="shrink-0 text-brand" />{item}</li>)}</ul>;
}

/** The plan someone is on and how to change it. `reference` is there after coming back from paying. */
export function PlanPage({ reference }: { reference?: string }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.organizer.user);
  const [info, setInfo] = useState<PlanInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(Boolean(reference));
  const latest = useRef(user);
  useEffect(() => { latest.current = user; }, [user]);

  useEffect(() => {
    if (!live) return;
    let active = true;
    let timer = 0;
    let left = reference ? 10 : 0;
    async function look() {
      try {
        const found = await readPlan(reference);
        if (!active) return;
        setInfo(found);
        if (latest.current && latest.current.plan !== found.plan) {
          dispatch(organizerActions.profileSaved({ ...latest.current, plan: found.plan }));
          dispatch(workspaceActions.outdated());
        }
        if (found.paid) {
          toast.success(`You’re on ${planName[found.plan]}`, { id: "plan" });
          window.history.replaceState(null, "", "/workspace/plan");
        } else if (left-- > 0) {
          timer = window.setTimeout(look, 3000);
          return;
        }
        setChecking(false);
      } catch (problem) {
        if (!active) return;
        setError((problem as Error).message);
        setChecking(false);
      }
    }
    void look();
    return () => { active = false; clearTimeout(timer); };
  }, [reference, dispatch]);

  async function pay() {
    setBusy(true);
    setError("");
    try {
      window.location.assign((await buyPro()).url);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }
  const plan = info?.plan ?? "free";
  const here = <span className="rounded-full bg-green-tint px-3 py-1.5 text-xs leading-none font-medium text-[#0a7a3c]">Your plan</span>;

  return (
    <main className={box}>
      <Link href="/workspace" className="mb-4 flex w-fit items-center gap-1 font-medium hover:underline"><ArrowLeft2 size="1rem" /> Back</Link>
      <h1 className="text-[2rem] leading-none font-extrabold">Your plan</h1>
      <p className="mt-2 text-sm font-light text-[#5c5c5c]">
        {!live ? "Plans work once the backend is connected." : !info ? "Loading your plan…" : info.until ? `${planName[plan]} until ${formatLongDate(info.until)}. It won’t renew by itself.` : `You’re on ${planName[plan]}. ${info.events === 1 ? "1 event is" : `${info.events} events are`} running now.`}
      </p>
      {checking && <p role="status" className="mt-6 rounded-lg bg-yellow-tint px-4 py-3 text-sm text-[#645116]">Checking your payment with Paystack. This takes a few seconds.</p>}
      {reference && !checking && plan === "free" && !error && <p role="alert" className="mt-6 rounded-lg bg-yellow-tint px-4 py-3 text-sm text-[#645116]">We haven’t seen a payment yet. If you paid, refresh this page in a minute. Please don’t pay twice.</p>}
      {error && <p role="alert" className="mt-6 rounded-lg bg-[#fdeceb] p-4 text-[#b3261e]">{error}</p>}
      <ul className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-6">
        <li className="flex flex-col rounded-2xl bg-white p-6">
          <div className="flex items-center justify-between"><h2 className="text-xl leading-none font-semibold">Free</h2>{info && plan === "free" && here}</div>
          <p className="mt-4 text-[2rem] leading-none font-bold">₦0</p>
          <Points items={included.free} />
        </li>
        <li className="flex flex-col rounded-2xl bg-white p-6 outline-2 outline-[#ff6e00]">
          <div className="flex items-center justify-between"><h2 className="text-xl leading-none font-semibold">Pro</h2>{plan === "pro" && here}</div>
          <p className="mt-4 text-[2rem] leading-none font-bold">{naira(PRO_PRICE)} <span className="text-base font-light">for {PLAN_DAYS} days</span></p>
          <p className="mt-5 text-sm font-medium">Everything in Free, plus:</p>
          <Points items={included.pro} />
          {live && info && plan !== "business" && <div className="mt-auto pt-8"><button type="button" disabled={busy || checking} onClick={pay} className={`${wideBrand}`}>{busy ? "Opening Paystack…" : plan === "pro" ? `Add ${PLAN_DAYS} more days` : "Upgrade to Pro"}</button></div>}
        </li>
        <li className="flex flex-col rounded-2xl bg-white p-6">
          <div className="flex items-center justify-between"><h2 className="text-xl leading-none font-semibold">Business</h2>{plan === "business" && here}</div>
          <p className="mt-4 text-[2rem] leading-none font-bold">₦70,000 <span className="text-base font-light">a month</span></p>
          <p className="mt-5 text-sm font-medium">Everything in Pro, plus:</p>
          <Points items={included.business} />
          {plan !== "business" && <div className="mt-auto pt-8"><Link href="/contact" className={`${wideSoft}`}>Talk to us</Link></div>}
        </li>
      </ul>
      <p className="mt-6 text-sm leading-snug font-light text-[#5c5c5c]">The service fee on tickets is the same on every plan. If a plan ends, your events, tickets and team keep working. You just can’t add new paid extras until you upgrade again.</p>
    </main>
  );
}
