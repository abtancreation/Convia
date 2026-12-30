"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { goTo } from "@/components/brand/PageCurtain";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { roleInfo, type Role } from "@/lib/access";
import { logOut } from "@/services/authService";
import { acceptInvite, keepInvite, readInvite } from "@/services/teamService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";

const button = "flex h-12 w-full cursor-pointer items-center justify-center rounded-full px-6 font-medium transition disabled:opacity-60";
const light = `${button} bg-white text-black hover:brightness-90`;
const dark = `${button} bg-[#181818] text-white hover:bg-[#242424]`;

export function JoinTeam({ inviteKey }: { inviteKey: string }) {
  const dispatch = useAppDispatch();
  const { user, ready } = useAppSelector((state) => state.organizer);
  const [invite, setInvite] = useState<{ team: string; email: string; role: Role } | null>(null);
  const [error, setError] = useState(inviteKey ? "" : "This link is incomplete. Open the one from your email.");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (inviteKey) readInvite(inviteKey).then(setInvite, (problem: Error) => setError(problem.message));
  }, [inviteKey]);

  async function join() {
    setBusy(true);
    try {
      await acceptInvite(inviteKey);
      dispatch(workspaceActions.outdated());
      goTo("/workspace");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }
  function signIn(path: string) {
    keepInvite(inviteKey);
    goTo(path);
  }
  async function switchAccount() {
    await logOut().catch(() => undefined);
    dispatch(organizerActions.signedOut());
    dispatch(workspaceActions.outdated());
  }

  if (error) return <><p role="alert" className="font-light">{error}</p><Link href="/" className={light}>Go home</Link></>;
  if (!invite || !ready) return <p aria-busy="true" className="font-light">Opening your invite…</p>;
  const right = user?.email.toLowerCase() === invite.email;
  return (
    <>
      <p className="text-lg leading-snug font-light"><strong className="font-semibold">{invite.team}</strong> invited you to join their team as <strong className="font-semibold">{roleInfo[invite.role].name}</strong>.</p>
      <p className="font-light text-white/80">{roleInfo[invite.role].text}</p>
      {right && <button type="button" disabled={busy} onClick={join} className={light}>{busy ? "Joining…" : "Join the team"}</button>}
      {!user && (
        <>
          <p className="font-light">Use <strong className="font-semibold break-words">{invite.email}</strong>, because the invite was sent there.</p>
          <button type="button" onClick={() => signIn("/signup")} className={light}>Create an account</button>
          <button type="button" onClick={() => signIn("/login")} className={dark}>I already have one</button>
        </>
      )}
      {user && !right && (
        <>
          <p className="font-light">You’re logged in as {user.email}, but this invite is for <strong className="font-semibold break-words">{invite.email}</strong>.</p>
          <button type="button" onClick={switchAccount} className={light}>Use another account</button>
        </>
      )}
    </>
  );
}
