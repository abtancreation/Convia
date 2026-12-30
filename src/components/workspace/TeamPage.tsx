"use client";

import { Add, ArrowLeft2, Copy } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Select, Text } from "@/components/ui/light-form";
import { useAppDispatch } from "@/hooks/store";
import { isBoss, roleInfo, type Role } from "@/lib/access";
import { live } from "@/lib/live";
import { includes } from "@/lib/plans";
import { changeMember, inviteToTeam, readTeam, removeFromTeam } from "@/services/teamService";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { Team, TeamMember } from "@/types";
import { PlanTag, usePlanGate } from "./PlanGate";
import { card, copyText, Modal, smallBrand, wide, wideBrand, wideSoft } from "./ui";

const box = "flex-1 rounded-t-3xl bg-panel px-6 pt-6 pb-16 text-black lg:mx-20 lg:mb-14 lg:min-h-[56.8125rem] lg:flex-none lg:rounded-[2.5rem] lg:p-8";
const pill = "shrink-0 rounded-full bg-brand-50 px-3 py-1.5 text-xs leading-none font-medium text-brand";

export function TeamPage({ team: asked }: { team?: string }) {
  const [team, setTeam] = useState<Team | null>(null);
  const [failed, setFailed] = useState("");
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState<"invite" | TeamMember | null>(null);
  const { has, allow, gate } = usePlanGate(team?.plan ?? "free", team?.role === "owner");
  const load = useCallback(() => readTeam(asked).then((found) => { setTeam(found); setFailed(""); }, (error: Error) => setFailed(error.message)), [asked]);
  useEffect(() => {
    if (live) void load();
  }, [load]);

  async function run(work: Promise<unknown>, done: string) {
    try {
      await work;
      toast.success(done);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  const where = (events: string[] | null) => (events ? events.map((id) => team?.events.find((event) => event.id === id)?.title ?? "A past event").join(", ") : "All events");

  return (
    <main className={box}>
      <Link href="/workspace" className="mb-4 flex w-fit items-center gap-1 font-medium hover:underline"><ArrowLeft2 size="1rem" /> Back</Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[2rem] leading-none font-extrabold">Team</h1>
          <p className="mt-2 text-sm font-light text-[#5c5c5c]">People who help you run your events. Each one only sees their own part.</p>
        </div>
        {team && <button type="button" className={smallBrand} onClick={() => allow("team", () => setOpen("invite"))}><Add size="1rem" /> Invite someone{!has("team") && <PlanTag feature="team" />}</button>}
      </header>
      {!live && <p className="mt-6 rounded-lg bg-yellow-tint px-4 py-3 text-sm text-[#645116]">Teams work once the backend is connected.</p>}
      {failed && <p role="alert" className="mt-6 rounded-lg bg-[#fdeceb] p-4 text-[#b3261e]">{failed}</p>}
      {live && !team && !failed && <p className="mt-10 font-light" aria-busy="true">Loading your team…</p>}
      {team && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6">
          <section className={card}>
            <h2 className="text-xl leading-none font-semibold">{team.name}’s team</h2>
            <ul className="mt-4 divide-y divide-line">
              {team.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-4">
                  <Image src={member.photo ?? "/events/avatar-a.webp"} alt="" width={160} height={160} unoptimized={Boolean(member.photo)} className="size-10 rounded-full object-cover" />
                  <p className="min-w-0 basis-[calc(100%-3.5rem)] text-sm leading-tight sm:flex-1 sm:basis-0"><strong className="block truncate text-base font-medium">{member.name}{member.you && " (you)"}</strong><span className="block truncate font-light">{member.email}</span>{member.role !== "owner" && <span className="block truncate font-light text-[#5c5c5c]">{where(member.events)}</span>}</p>
                  <span className={`${pill} max-sm:ml-13`}>{roleInfo[member.role].name}</span>
                  {member.role !== "owner" && !member.you && (team.role === "owner" || member.role !== "admin") && <button type="button" aria-label={`Change ${member.name}’s access`} onClick={() => setOpen(member)} className="h-9 cursor-pointer px-2 text-sm font-medium text-brand hover:underline">Change</button>}
                </li>
              ))}
              {team.invites.map((invite) => (
                <li key={invite.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-4">
                  <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-panel text-lg font-semibold text-[#5c5c5c]">{invite.email[0].toUpperCase()}</span>
                  <p className="min-w-0 basis-[calc(100%-3.5rem)] text-sm leading-tight sm:flex-1 sm:basis-0"><strong className="block truncate text-base font-medium">{invite.email}</strong><span className="block truncate font-light text-[#5c5c5c]">Invited · {where(invite.events)}</span></p>
                  <span className={`${pill} max-sm:ml-13`}>{roleInfo[invite.role].name}</span>
                  <button type="button" aria-label={`Take back the invite for ${invite.email}`} onClick={() => run(removeFromTeam({ team: team.id, invite: invite.id }), "Invite taken back")} className="h-9 cursor-pointer px-2 text-sm font-medium text-danger hover:underline">Take back</button>
                </li>
              ))}
            </ul>
          </section>
          <div className="flex flex-col gap-4 lg:gap-6">
            <section className={card}>
              <h2 className="text-xl leading-none font-semibold">What each role can do</h2>
              <dl className="mt-4 flex flex-col gap-4 text-sm leading-tight">
                {(Object.keys(roleInfo) as Role[]).map((role) => <div key={role}><dt className="font-medium">{roleInfo[role].name}</dt><dd className="mt-1 font-light">{roleInfo[role].text}</dd></div>)}
              </dl>
            </section>
            {team.others.length > 0 && (
              <section className={card}>
                <h2 className="text-xl leading-none font-semibold">Your other teams</h2>
                <ul className="mt-2 divide-y divide-line">
                  {team.others.map((other) => (
                    <li key={other.id} className="flex items-center gap-3 py-3 text-sm">
                      <p className="min-w-0 flex-1 leading-tight"><strong className="block truncate font-medium">{other.name}</strong><span className="font-light">{roleInfo[other.role].name}</span></p>
                      {isBoss(other.role) && <Link href={other.role === "owner" ? "/workspace/team" : `/workspace/team?of=${other.id}`} className="font-medium text-brand hover:underline">Open</Link>}
                      {other.role !== "owner" && <button type="button" onClick={() => run(removeFromTeam({ team: other.id }).then(() => { dispatch(workspaceActions.outdated()); }), `You left ${other.name}’s team`)} className="cursor-pointer font-medium text-danger hover:underline">Leave</button>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
      {gate}
      {open && team && <AccessModal team={team} member={open === "invite" ? undefined : open} onClose={() => setOpen(null)} onSaved={load} />}
    </main>
  );
}

/** Invites someone, or changes what a member can do. */
function AccessModal({ team, member, onClose, onSaved }: { team: Team; member?: TeamMember; onClose: () => void; onSaved: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>(member?.role ?? "manager");
  const [some, setSome] = useState(Boolean(member?.events));
  const [events, setEvents] = useState<string[]>(member?.events ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ link: string; emailed: boolean } | null>(null);
  const choices: Role[] = team.role === "owner" ? ["admin", "manager", "finance", "door"] : ["manager", "finance", "door"];

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await onSaved();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
      return;
    }
    setBusy(false);
  }
  function save(event: FormEvent) {
    event.preventDefault();
    const access = { team: team.id, role, events: role !== "admin" && some ? events : null };
    if (access.events?.length === 0) return setError("Choose at least one event.");
    void run(async () => {
      if (member) {
        await changeMember({ ...access, id: member.id });
        toast.success(`${member.name}’s access changed`);
        onClose();
      } else setSent(await inviteToTeam({ ...access, email: email.trim() }));
    });
  }
  const remove = () => run(async () => {
    await removeFromTeam({ team: team.id, id: member!.id });
    toast.success(`${member!.name} was removed`);
    onClose();
  });

  if (sent) {
    return (
      <Modal key="sent" title="Invite ready" intro={sent.emailed ? `We emailed ${email}.` : `We couldn’t email ${email}, so send them this link yourself.`} onClose={onClose}>
        <p className="rounded bg-panel px-4 py-4 leading-tight font-light">The link works for 7 days, and only for an account with that email.</p>
        <button type="button" className={`${wideBrand} mt-8`} onClick={() => copyText(sent.link, "Invite link copied")}><Copy size="1.25rem" /> Copy invite link</button>
        <button type="button" className="mt-4 h-10 w-full cursor-pointer font-medium text-brand" onClick={onClose}>Done</button>
      </Modal>
    );
  }
  return (
    <Modal key="form" title={member ? `${member.name}’s access` : "Invite someone"} intro={member ? undefined : "They log in with their own account."} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-6">
        {!member && <Text label="Email" type="email" value={email} maxLength={200} autoComplete="off" placeholder="name@example.com" onText={setEmail} />}
        <Select label="Role" value={role} onText={(next) => setRole(next as Role)}>{choices.map((choice) => <option key={choice} value={choice}>{roleInfo[choice].name}</option>)}</Select>
        <p className="-mt-4 text-sm leading-tight font-light">{roleInfo[role].text}</p>
        {role !== "admin" && team.events.length > 0 && (
          <Select label="Which events?" value={some ? "some" : "all"} onText={(which) => setSome(which === "some")}><option value="all">All events, including new ones</option><option value="some" disabled={!includes(team.plan, "teamByEvent") && !member?.events}>Only some events{!includes(team.plan, "teamByEvent") && " (Business)"}</option></Select>
        )}
        {role !== "admin" && some && (
          <fieldset className="flex max-h-56 flex-col gap-3 overflow-y-auto rounded-2xl bg-panel p-4">
            <legend className="sr-only">Events</legend>
            {team.events.map((event) => (
              <label key={event.id} className="flex cursor-pointer items-center gap-2.5 font-light">
                <input type="checkbox" checked={events.includes(event.id)} onChange={(e) => setEvents(e.target.checked ? [...events, event.id] : events.filter((id) => id !== event.id))} className="size-4 shrink-0 accent-brand" />{event.title}
              </label>
            ))}
          </fieldset>
        )}
        {error && <p role="alert" className="leading-tight font-medium text-danger">{error}</p>}
        <div className="mt-2 grid grid-cols-2 gap-4">
          <button type="button" className={wideSoft} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className={wideBrand}>{busy ? "Please wait…" : member ? "Save Changes" : "Send Invite"}</button>
        </div>
        {member && <button type="button" disabled={busy} onClick={remove} className={`${wide} text-danger hover:bg-[#fdeceb]`}>Remove from team</button>}
      </form>
    </Modal>
  );
}
