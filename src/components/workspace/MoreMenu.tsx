"use client";

import { Add, ArrowRight2, Money, Profile2User, Setting2, StatusUp } from "iconsax-reactjs";
import { toast } from "sonner";
import Link from "next/link";
import { useAppDispatch } from "@/hooks/store";
import { useWork } from "@/hooks/useWork";
import { sectionsFor } from "@/lib/access";
import { formatCardDate } from "@/lib/dates";
import { balance } from "@/lib/payouts";
import { live } from "@/lib/live";
import { logOut } from "@/services/authService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { wide, wideBrand } from "./ui";

/** The phone's fourth tab: everything that doesn't fit in the tab bar. */
export function MoreMenu() {
  const { work, now, summary, base, role, boss } = useWork();
  const dispatch = useAppDispatch();
  const links = [
    { href: `${base}/attendees`, label: "Attendees", detail: `${summary.sold.toLocaleString("en-NG")} people · ${summary.checkedIn.toLocaleString("en-NG")} checked in`, Icon: Profile2User },
    { href: `${base}/analytics`, label: "Analytics", detail: "Sales, audience and sources", Icon: StatusUp },
    { href: `${base}/payouts`, label: "Payouts", detail: `₦${balance(work, now).available.toLocaleString("en-NG")} available`, Icon: Money },
    { href: `${base}/settings`, label: "Settings", detail: "Event, tickets and notifications", Icon: Setting2 },
  ].filter(({ href }) => sectionsFor[role].some((id) => href === `${base}/${id}`));

  async function leave() {
    try {
      await logOut();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t log you out. Try again.");
      return;
    }
    // The sign-in check around the workspace then opens the log in page.
    dispatch(organizerActions.signedOut());
    if (live) dispatch(workspaceActions.outdated());
  }

  return (
    <div className="lg:max-w-[33rem]">
      <h1 className="text-[1.75rem] leading-none font-medium">More</h1>
      <div className="mt-6 rounded-2xl bg-white p-4">
        <p className="leading-tight font-semibold">{work.event.title}</p>
        <p className="mt-1.5 text-sm text-[#5c5c5c]">{formatCardDate(work.event.startsAt)} · {work.cancelled ? "Cancelled" : "Published"}</p>
      </div>
      <ul className="mt-4 rounded-2xl bg-white p-2">
        {links.map(({ href, label, detail, Icon }) => (
          <li key={label}>
            <Link href={href} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-panel">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-panel"><Icon size="1.25rem" /></span>
              <span className="min-w-0 flex-1 leading-tight font-medium">{label}<span className="block truncate text-sm leading-snug font-normal text-[#5c5c5c]">{detail}</span></span>
              <ArrowRight2 size="1.25rem" className="text-[#8c8c8c]" />
            </Link>
          </li>
        ))}
      </ul>
      {boss && <Link href={work.team ? `/workspace/team?of=${work.team}` : "/workspace/team"} className={`${wide} mt-4 bg-white`}>Team</Link>}
      <Link href="/create" className={`${wideBrand} mt-8 h-14`}><Add size="1.25rem" /> Create Event</Link>
      <button type="button" onClick={leave} className={`${wide} mt-4 bg-white text-danger`}>Log Out</button>
    </div>
  );
}
