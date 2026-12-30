"use client";

import { goTo } from "@/components/brand/PageCurtain";
import { Add } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { createSteps, stepError, type CreateStep } from "@/lib/eventDraft";
import { organizerActions } from "@/store/slices/organizerSlice";
import { AboutFields, CoverField, NameFields, RegistrationFields, TicketFields, WhenFields, type StepProps } from "./fields";

type Screen = {
  Fields: ComponentType<StepProps>;
  /** Without a title, the event's own name is shown. */
  title?: { text: string; src: string; width: number; height: number };
  /** The first three steps have the illustration beside them. */
  picture?: boolean;
};

const screens: Record<CreateStep, Screen> = {
  name: { Fields: NameFields, picture: true, title: { text: "Create an event", src: "/titles/create.svg", width: 213, height: 22 } },
  about: { Fields: AboutFields, picture: true },
  cover: { Fields: CoverField, picture: true },
  when: { Fields: WhenFields, title: { text: "Date & Location", src: "/titles/date.svg", width: 213, height: 22 } },
  tickets: { Fields: TicketFields, title: { text: "Tickets", src: "/titles/tickets.svg", width: 95, height: 22 } },
  registration: { Fields: RegistrationFields, title: { text: "Registration", src: "/titles/registration.svg", width: 157, height: 28 } },
};

export function CreateEvent() {
  const dispatch = useAppDispatch();
  const { ready, draft } = useAppSelector((state) => state.organizer);
  const [problem, setProblem] = useState<{ step: CreateStep; text: string } | null>(null);

  // The step lives in the address, so the phone's back button goes back one step.
  const asked = createSteps.indexOf(useSearchParams().get("step") as CreateStep);
  let index = Math.max(0, asked);
  if (ready) {
    // eslint-disable-next-line react-hooks/purity -- only decides whether a start time has passed
    const now = Date.now();
    const unfinished = createSteps.findIndex((step) => stepError(draft, step, now));
    if (unfinished >= 0) index = Math.min(index, unfinished);
  }
  const step = createSteps[index];
  const { Fields, title, picture } = screens[step];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = stepError(draft, step, Date.now());
    if (text) {
      setProblem({ step, text });
      return;
    }
    setProblem(null);
    const next = createSteps[index + 1];
    goTo(next ? `/create?step=${next}` : "/create/summary");
  }

  return (
    <main className="relative isolate flex min-h-screen flex-col bg-white text-black md:items-center md:justify-center md:bg-black md:p-10">
      {/* The workspace waits behind the pop-up, as in the design. */}
      <div aria-hidden className="absolute inset-0 -z-10 hidden overflow-hidden md:block">
        <div className="wash-night absolute inset-0" />
        <Image src="/landing/dashboard.webp" alt="" fill preload sizes="50vw" className="scale-105 object-cover object-top opacity-50 blur-lg" />
        <div className="absolute inset-0 bg-black/35" />
      </div>

      <div className={`flex w-full flex-1 flex-col md:flex-none md:overflow-hidden md:rounded-3xl md:bg-white ${picture ? "md:max-w-[37.5rem] lg:max-w-none lg:w-[61.375rem] lg:flex-row" : "md:max-w-[37.5rem]"}`}>
        {picture && (
          <div className="relative hidden w-[23.875rem] shrink-0 lg:block">
            <Image src="/pages/art-create.webp" alt="" fill preload sizes="24vw" className="object-cover" />
          </div>
        )}
        <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col p-6 md:p-10">
          <ol aria-label={`Step ${index + 1} of ${createSteps.length}`} className="mb-7 grid grid-cols-6 gap-2 md:hidden">
            {createSteps.map((name, i) => <li key={name} className={`h-1.5 rounded-full ${i <= index ? "bg-brand" : "bg-brand-200"}`} />)}
          </ol>
          <header className="mb-8 flex items-start justify-between gap-4 md:mb-10">
            <div className="min-w-0">
              <h1 className="text-[1.75rem] leading-none font-bold break-words">
                {title ? (
                  <>
                    <span className="sr-only">{title.text}</span>
                    <Image src={title.src} alt="" width={title.width} height={title.height} unoptimized style={{ width: `${title.width / 16}rem` }} className="h-auto" />
                  </>
                ) : (
                  draft.name
                )}
              </h1>
              {step === "name" && <p className="mt-2 text-sm leading-none font-light">Let’s get your event started.</p>}
            </div>
            <Link href="/" aria-label="Close. Your answers are kept." className="-mt-2 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full transition hover:bg-panel">
              <Add size="1.75rem" className="rotate-45" />
            </Link>
          </header>
          <div className="flex flex-col gap-6">
            <Fields draft={draft} change={(next) => dispatch(organizerActions.draftChanged(next))} />
          </div>
          {problem?.step === step && <p role="alert" className="mt-6 text-base leading-tight font-medium text-danger">{problem.text}</p>}
          <button type="submit" className={`h-12 w-full cursor-pointer rounded-full bg-brand text-base font-medium text-white transition hover:bg-brand-800 ${problem?.step === step ? "mt-4" : "mt-8 md:mt-10"}`}>
            {step === "registration" ? "Review Event" : step === "cover" && !draft.cover ? "Continue without an image" : "Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
