"use client";

import { goTo } from "@/components/brand/PageCurtain";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { usePublish } from "@/hooks/usePublish";
import { createSteps, stepError } from "@/lib/eventDraft";
import { upgradeText } from "@/lib/plans";
import { organizerActions } from "@/store/slices/organizerSlice";
import type { EventDraft } from "@/types";
import { AboutFields, CoverField, NameFields, RegistrationFields, TicketFields, WhenFields } from "./fields";

function Part({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      {title && <h2 className="text-[2rem] leading-none font-medium">{title}</h2>}
      {children}
    </section>
  );
}

/** Everything on one page, to check and change before publishing. */
export function EventSummary() {
  const dispatch = useAppDispatch();
  const publish = usePublish();
  const { ready, user, draft } = useAppSelector((state) => state.organizer);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const step = { draft, change: (next: Partial<EventDraft>) => dispatch(organizerActions.draftChanged(next)) };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const now = Date.now();
    const text = createSteps.map((name) => stepError(draft, name, now)).find(Boolean) ?? "";
    setProblem(text);
    if (text) return;
    if (!user) {
      goTo("/signup?next=publish");
      return;
    }
    setPending(true);
    try {
      await publish(user);
    } catch (failed) {
      setProblem((failed as Error).message);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setPending(false);
    }
  }

  const button = "h-14 cursor-pointer rounded-full bg-brand px-8 text-lg font-medium text-white transition hover:bg-brand-800 disabled:opacity-60";
  return (
    <main className="wash-night min-h-screen max-md:bg-white max-md:bg-none max-md:text-black md:px-6 md:py-10 lg:px-20 lg:pt-20 lg:pb-[6.8rem]">
      <form onSubmit={submit}>
        <header className="flex items-center justify-between gap-6 p-6 pb-0 md:p-0">
          <div>
            <h1>
              <span className="text-[1.75rem] leading-none font-bold md:sr-only">Event Summary</span>
              <Image src="/titles/summary.svg" alt="" width={415} height={56} unoptimized className="hidden h-auto w-[25.9rem] md:block" />
            </h1>
            <p className="mt-2 text-base leading-none font-light md:mt-4 md:text-2xl md:leading-none">Check your details before you publish.</p>
          </div>
          <button type="submit" disabled={pending} className={`${button} hidden md:block lg:h-[4.25rem] lg:text-xl`}>{pending ? "Publishing…" : "Publish Event"}</button>
        </header>
        {problem && <p role="alert" className="mx-6 mt-6 rounded-lg bg-[#fdeceb] px-4 py-3 font-medium text-danger md:mx-0">{problem}{problem === upgradeText.events && <> <Link href="/workspace/plan" className="whitespace-nowrap underline">See Pro</Link></>}</p>}

        <div aria-busy={!ready} className="grid gap-10 bg-white p-6 text-black md:mt-10 md:rounded-3xl md:p-10 lg:mt-20 lg:grid-cols-2 lg:gap-x-40">
          <div className="flex min-w-0 flex-col gap-10">
            <Part>
              <NameFields {...step} />
              <AboutFields {...step} />
              <CoverField {...step} />
            </Part>
            <Part title="Tickets"><TicketFields {...step} /></Part>
          </div>
          <div className="flex min-w-0 flex-col gap-10">
            <Part title="Date & Location"><WhenFields {...step} /></Part>
            <Part title="Registration"><RegistrationFields {...step} /></Part>
          </div>
          <p className="text-sm leading-snug font-light lg:col-span-2">By publishing, you agree to the <Link href="/terms" target="_blank" className="font-medium underline">terms of use</Link>. If you cancel, buyers get their ticket money back, including any you already withdrew.</p>
          <button type="submit" disabled={pending} className={`${button} md:hidden`}>{pending ? "Publishing…" : "Publish Event"}</button>
        </div>
      </form>
    </main>
  );
}
