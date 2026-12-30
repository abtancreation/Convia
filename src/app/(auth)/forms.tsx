"use client";

import { goTo } from "@/components/brand/PageCurtain";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionForm } from "@/components/ActionForm";
import { PreviewNote } from "@/components/PreviewNote";
import { Field } from "@/components/ui/Field";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { usePublish } from "@/hooks/usePublish";
import { live } from "@/lib/live";
import type { Next } from "@/lib/next";
import * as auth from "@/services/authService";
import { takeInvite } from "@/services/teamService";
import { organizerActions } from "@/store/slices/organizerSlice";
import type { User } from "@/types";

const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const link = "text-center text-base leading-none font-medium hover:underline";
const lightLink = "flex h-12 items-center justify-center rounded-full bg-white px-6 font-medium text-black transition hover:brightness-90";
const query = (next: Next) => (next ? `?next=${next}` : "");

function samePasswords(data: FormData) {
  if (data.get("password") !== data.get("confirm")) throw new Error("The passwords don’t match.");
}

/** After signing in: go back to a team invite, publish the waiting event, or open the workspace. */
function useContinue(then: Next) {
  const dispatch = useAppDispatch();
  const publishDraft = usePublish();
  return async (user: User) => {
    dispatch(organizerActions.signedIn(user));
    const invite = takeInvite();
    if (invite) goTo(`/join?key=${encodeURIComponent(invite)}`);
    else if (then === "publish") {
      // They have an account now, so a problem is best shown where the event can be changed.
      await publishDraft(user).catch((problem: Error) => {
        toast.error(problem.message, { duration: 12_000 });
        goTo("/create/summary");
      });
    } else goTo(then === "plan" ? "/workspace/plan" : "/workspace");
  };
}

const googleStyle = "flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-[#181818] text-base text-[#a0a0a0] transition hover:bg-[#242424]";

/** Left out on the real site until its Google keys are added. */
function Google({ then }: { then: Next }) {
  const ready = process.env.NEXT_PUBLIC_GOOGLE === "on";
  if (live && !ready) return null;
  const inside = <><Image src="/pages/google.webp" alt="" width={96} height={96} className="size-6" /> Sign In With Google</>;
  return (
    <>
      <div className="flex items-center gap-4 text-sm leading-none font-light">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#545454]" />
        or continue with
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#545454]" />
      </div>
      {live ? (
        // An ordinary link, because it leaves the site.
        <a href={`/api/account/google${query(then)}`} className={googleStyle}>{inside}</a>
      ) : (
        <button type="button" onClick={() => toast.info("Google sign-in isn’t connected yet.")} className={googleStyle}>{inside}</button>
      )}
    </>
  );
}

const problems: Record<string, string> = {
  google: "Google didn’t sign you in. Please try again.",
  taken: "You already have an account with this email. Log in with your password.",
};

/** The page after coming back from Google: goes on with an invite, a waiting event, or the workspace. */
export function AfterGoogle({ then }: { then: Next }) {
  const next = useContinue(then);
  // The browser has just loaded the site again, so the draft first has to be read back.
  const { ready, user } = useAppSelector((state) => state.organizer);
  const started = useRef(false);
  const [error, setError] = useState("");
  useEffect(() => {
    // Publishing must happen once, also when React runs this twice while developing.
    if (!ready || started.current) return;
    started.current = true;
    if (user) next(user).catch((problem: Error) => setError(problem.message));
    else goTo("/login?problem=google");
  });
  if (!error) return <p aria-live="polite" className="font-light">Please wait…</p>;
  return (
    <>
      <p role="alert" className="font-light">You’re signed in, but something went wrong: {error}</p>
      <Link href="/workspace" className={lightLink}>Open my workspace</Link>
    </>
  );
}

export function LoginForm({ then, problem }: { then: Next; problem?: string }) {
  const next = useContinue(then);
  return (
    <>
      {problem && problems[problem] && <p role="alert" className="rounded-lg bg-yellow-tint px-4 py-3 text-sm leading-snug text-[#645116]">{problems[problem]}</p>}
      <PreviewNote>Preview: accounts aren’t connected yet, so any email and password work. Don’t use a real password.</PreviewNote>
      <ActionForm
        submitLabel="Log in"
        action={async (d) => next(await auth.logIn(value(d, "email"), String(d.get("password"))))}
        after={<p className="text-center">Don’t have an account? <Link href={`/signup${query(then)}`} className="font-bold hover:underline">Create one</Link></p>}
      >
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          aside={<Link href="/forgot-password" className="text-sm text-white/60 hover:text-white">Forgot Password?</Link>}
        />
      </ActionForm>
      <Google then={then} />
    </>
  );
}

export function SignupForm({ then }: { then: Next }) {
  const user = useAppSelector((state) => state.organizer.user);
  const known = then === "plan" && Boolean(user);
  // "Start with Pro" leads here, also for people who already have an account.
  useEffect(() => { if (known) goTo("/workspace/plan"); }, [known]);
  return (
    <>
      <PreviewNote>Preview: accounts aren’t connected yet and nothing is emailed. Don’t use a real password.</PreviewNote>
      <ActionForm
        submitLabel={then === "publish" ? "Create Account & Publish" : "Create Account"}
        action={async (d) => {
          samePasswords(d);
          await auth.signUp(value(d, "name"), value(d, "email"), String(d.get("password")));
          goTo(`/verify${query(then)}`);
        }}
        after={<p className="text-center">Already have an account? <Link href={`/login${query(then)}`} className="font-bold hover:underline">Log in</Link></p>}
      >
        <Field label="Full Name" name="name" autoComplete="name" />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
        <Field label="Confirm Password" name="confirm" type="password" minLength={8} autoComplete="new-password" />
      </ActionForm>
      <Google then={then} />
    </>
  );
}

export function VerifyForm({ then }: { then: Next }) {
  const next = useContinue(then);
  return (
    <>
      <div>
        <h2 className="text-[1.75rem] leading-none font-medium tracking-tight md:text-4xl md:leading-none">Verify Email Address</h2>
        <p className="mt-2 text-base leading-none font-light">A code has been sent to your mail</p>
      </div>
      <PreviewNote>Preview: no email was sent. Type any 6 digits to continue.</PreviewNote>
      <ActionForm submitLabel="Verify Code" action={async (d) => next(await auth.verifyEmail(value(d, "code")))}>
        <Field label="Verification Code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" />
      </ActionForm>
      {live && <p className="text-center font-light">No code yet? Check your spam folder, or <Link href={`/signup${query(then)}`} className="font-bold hover:underline">sign up again</Link>.</p>}
    </>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  async function resend() {
    try {
      await auth.requestPasswordReset(email);
      toast.info(live ? "If there’s an account, a new link is on its way." : "Preview: no email was sent.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t send that. Try again.");
    }
  }
  if (email) {
    return (
      <>
        <PreviewNote>Preview: no email was sent, because accounts aren’t connected yet.</PreviewNote>
        <p className="font-light">If there’s an account for <strong className="font-semibold break-words">{email}</strong>, a reset link will arrive there. It works for 30 minutes. Check your spam folder if you don’t see it.</p>
        <button type="button" onClick={resend} className={`${lightLink} cursor-pointer`}>Resend link</button>
        <Link href="/login" className={link}>Back to Log in</Link>
      </>
    );
  }
  return (
    <>
      <ActionForm
        submitLabel="Send reset link"
        action={async (d) => {
          await auth.requestPasswordReset(value(d, "email"));
          setEmail(value(d, "email"));
        }}
      >
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
      </ActionForm>
      <Link href="/login" className={link}>Back to Log in</Link>
    </>
  );
}

export function ResetPasswordForm({ resetKey }: { resetKey: string }) {
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <>
        <p className="font-light">Your password is updated. You can now log in with your new password.</p>
        <Link href="/login" className={lightLink}>Log in</Link>
      </>
    );
  }
  return (
    <>
      <PreviewNote>Preview: accounts aren’t connected yet, so this doesn’t change a password.</PreviewNote>
      <ActionForm
        submitLabel="Save password"
        action={async (d) => {
          samePasswords(d);
          await auth.resetPassword(String(d.get("password")), resetKey);
          setDone(true);
        }}
      >
        <Field label="New password" name="password" type="password" minLength={8} autoComplete="new-password" />
        <Field label="Confirm new password" name="confirm" type="password" minLength={8} autoComplete="new-password" />
      </ActionForm>
    </>
  );
}
