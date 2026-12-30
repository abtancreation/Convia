"use client";

import { Element3, Money, Profile2User, ScanBarcode, Setting2, StatusUp, Ticket, type Icon } from "iconsax-reactjs";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAppSelector } from "@/hooks/store";
import { useLiveEvent } from "@/hooks/useLiveEvent";
import { sectionsFor } from "@/lib/access";
import { WorkContext } from "@/hooks/useWork";

export const sections: { id: string; label: string; Icon: Icon }[] = [
  { id: "", label: "Overview", Icon: Element3 },
  { id: "tickets", label: "Tickets", Icon: Ticket },
  { id: "attendees", label: "Attendees", Icon: Profile2User },
  { id: "analytics", label: "Analytics", Icon: StatusUp },
  { id: "payouts", label: "Payouts", Icon: Money },
  { id: "check-in", label: "Check-in", Icon: ScanBarcode },
  { id: "settings", label: "Settings", Icon: Setting2 },
];

const phoneTabs = [
  { id: "", label: "Overview", Icon: Element3 },
  { id: "tickets", label: "Tickets", Icon: Ticket },
  { id: "check-in", label: "Check-in", Icon: ScanBarcode },
  { id: "more", label: "More", Icon: Setting2 },
];

/** The light panel with its icon rail, or a tab bar along the bottom on phones. */
export function EventFrame({ children }: { children: ReactNode }) {
  const { slug } = useParams<{ slug: string }>();
  const current = usePathname().split("/")[3] ?? "";
  const work = useAppSelector((state) => state.workspace.events.find((item) => item.event.slug === slug));
  useLiveEvent(work);
  const router = useRouter();
  const allowed = sectionsFor[work?.role ?? "owner"];
  const mine = sections.filter((section) => allowed.includes(section.id));
  // People with only a couple of pages get all of them in the tab bar, so they don't need More.
  const few = mine.length < phoneTabs.length;
  const blocked = Boolean(work) && !allowed.includes(current) && (few || current !== "more");
  useEffect(() => {
    if (blocked) router.replace(`/workspace/${slug}${allowed[0] && `/${allowed[0]}`}`);
  }, [blocked, router, slug, allowed]);

  if (!work) {
    return (
      <main className="flex flex-1 flex-col items-center px-6 py-24 text-center">
        <h1 className="text-3xl font-bold">We can’t find that event</h1>
        <p className="mt-3 font-light text-white/80">It may have been created in another browser tab.</p>
        <Link href="/workspace" className="mt-8 flex h-12 items-center rounded-full bg-white px-6 font-medium text-black">Go to My Events</Link>
      </main>
    );
  }

  const base = `/workspace/${slug}`;
  const href = (id: string) => (id ? `${base}/${id}` : base);
  const tabs = few ? allowed.map((id) => mine.find((section) => section.id === id)!) : phoneTabs;
  const phoneTab = tabs.some((tab) => tab.id === current) ? current : "more";

  return (
    <WorkContext value={work}>
      <div data-few={few || undefined} className="workspace-panel flex-1 rounded-t-3xl bg-panel text-black lg:mx-20 lg:mb-14 lg:min-h-[56.8125rem] lg:flex-none">
        <nav aria-label="Manage event" className="absolute top-4 left-4 hidden flex-col gap-4 lg:flex">
          {mine.map(({ id, label, Icon }) => (
            <Link
              key={label}
              href={href(id)}
              aria-label={label}
              title={label}
              aria-current={current === id ? "page" : undefined}
              className="flex size-14 items-center justify-center rounded-full bg-white text-black transition hover:bg-brand-200 aria-[current=page]:bg-brand-800 aria-[current=page]:text-white"
            >
              <Icon size="1.5rem" />
            </Link>
          ))}
        </nav>
        <main className="px-6 pt-6 pb-28 lg:py-8 lg:pr-6 lg:pl-28">{!blocked && children}</main>
      </div>
      <nav aria-label="Manage event" className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-line bg-white px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[#545454] lg:hidden">
        {tabs.map(({ id, label, Icon }) => (
          <Link key={label} href={href(id)} aria-current={phoneTab === id ? "page" : undefined} className="group flex flex-col items-center gap-1 text-xs aria-[current=page]:font-bold aria-[current=page]:text-brand">
            <span className="flex size-9 items-center justify-center rounded-full text-black group-aria-[current=page]:bg-brand-800 group-aria-[current=page]:text-white"><Icon size="1rem" /></span>
            {label}
          </Link>
        ))}
      </nav>
    </WorkContext>
  );
}
