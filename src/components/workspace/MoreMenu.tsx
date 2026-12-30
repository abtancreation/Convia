"use client";

import { Add, ArrowRight2, Money, Profile2User, Setting2, Sms, StatusUp, UserAdd } from "iconsax-reactjs";
import { toast } from "sonner";
import Link from "next/link";
import { useState } from "react";
import { useAppDispatch } from "@/hooks/store";
import { useWork } from "@/hooks/useWork";
import { sectionsFor } from "@/lib/access";
import { formatCardDate } from "@/lib/dates";
import { balance } from "@/lib/payouts";
import { live } from "@/lib/live";
import { logOut } from "@/services/authService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { HostsModal } from "./HostsModal";
import { InviteModal } from "./InviteModal";
import { PlanTag, usePlanGate } from "./PlanGate";
import { wide, wideBrand } from "./ui";

/** The phone's fourth tab: everything that doesn't fit in the tab bar. */
export function MoreMenu() {
  const { work, now, summary, base, role, boss, edits, plan } = useWork();
  const dispatch = useAppDispatch();
  const { has, allow, gate } = usePlanGate(plan, boss);
  const [open, setOpen] = useState<"invite" | "hosts" | null>(null);
  const ended = new Date(work.event.endsAt ?? work.event.startsAt).getTime() < now;
  const { sent, joined } = work.invites ?? { sent: 0, joined: 0 };
  const hosts = work.event.hosts?.length ?? 0;
  const actions = edits && !work.cancelled ? [
    ...(ended ? [] : [{ id: "invite" as const, label: "Invite guests", detail: sent ? `${sent.toLocaleString("en-NG")} invited · ${joined.toLocaleString("en-NG")} with a ticket` : "By email", Icon: Sms }]),
    { id: "hosts" as const, label: "Hosts", detail: hosts ? `${hosts} on your event page` : "Shown on your event page", Icon: UserAdd },
  ] : [];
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
        {actions.map(({ id, label, detail, Icon }) => (
          <li key={id}>
            <button type="button" onClick={() => (id === "invite" ? allow("invites", () => setOpen(id)) : setOpen(id))} className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2.5 text-left hover:bg-panel">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-panel"><Icon size="1.25rem" /></span>
              <span className="min-w-0 flex-1 leading-tight font-medium">{label}{id === "invite" && !has("invites") && <PlanTag feature="invites" />}<span className="block truncate text-sm leading-snug font-normal text-[#5c5c5c]">{detail}</span></span>
              <ArrowRight2 size="1.25rem" className="text-[#8c8c8c]" />
            </button>
          </li>
        ))}
      </ul>
      {boss && <Link href={work.team ? `/workspace/team?of=${work.team}` : "/workspace/team"} className={`${wide} mt-4 bg-white`}>Team</Link>}
      {role === "owner" && <Link href="/workspace/plan" className={`${wide} mt-4 bg-white`}>Plan</Link>}
      <Link href="/create" className={`${wideBrand} mt-8 h-14`}><Add size="1.25rem" /> Create Event</Link>
      <button type="button" onClick={leave} className={`${wide} mt-4 bg-white text-danger`}>Log Out</button>
      {gate}
      {open === "invite" && <InviteModal onClose={() => setOpen(null)} />}
      {open === "hosts" && <HostsModal onClose={() => setOpen(null)} />}
    </div>
  );
}
