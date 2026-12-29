"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui/Field";
import * as auth from "@/services/authService";

const value = (data: FormData, key: string) => String(data.get(key) ?? "");

export function LoginForm() {
  return (
    <>
      <ActionForm submitLabel="Log in" action={(d) => auth.logIn(value(d, "email"), value(d, "password"))}>
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        <Link href="/forgot-password" className="self-end text-sm text-white/60 hover:text-white">
          Forgot password?
        </Link>
      </ActionForm>
      <p className="text-center text-sm">
        Don’t have an account? <Link href="/signup" className="font-bold">Create one</Link>
      </p>
    </>
  );
}

export function SignupForm() {
  return (
    <>
      <ActionForm
        submitLabel="Create account"
        action={(d) => auth.signUp(value(d, "name"), value(d, "email"), value(d, "password"))}
      >
        <Field label="Full name" name="name" autoComplete="name" />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" minLength={8} autoComplete="new-password" />
      </ActionForm>
      <p className="text-center text-sm">
        Already have an account? <Link href="/login" className="font-bold">Log in</Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  return (
    <>
      <ActionForm submitLabel="Send reset link" action={(d) => auth.requestPasswordReset(value(d, "email"))}>
        <Field label="Email" name="email" type="email" autoComplete="email" />
      </ActionForm>
      <Link href="/login" className="text-center text-sm font-semibold">Back to Log in</Link>
    </>
  );
}

export function ResetPasswordForm() {
  return (
    <ActionForm
      submitLabel="Save password"
      action={async (d) => {
        if (value(d, "password") !== value(d, "confirm")) {
          toast.error("The passwords don’t match.");
          return;
        }
        await auth.resetPassword(value(d, "password"));
      }}
    >
      <Field label="New password" name="password" type="password" minLength={8} autoComplete="new-password" />
      <Field label="Confirm new password" name="confirm" type="password" minLength={8} autoComplete="new-password" />
    </ActionForm>
  );
}
