"use client";

import { ArrowLeft2 } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PreviewNote } from "@/components/PreviewNote";
import { Text } from "@/components/ui/light-form";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { readCover } from "@/lib/cover";
import { live } from "@/lib/live";
import { saveProfile } from "@/services/authService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { PinModal } from "./PinModal";

const noPasswords = { current: "", next: "", again: "" };

export function Profile() {
  const user = useAppSelector((state) => state.organizer.user)!;
  const dispatch = useAppDispatch();
  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone ?? "", photo: user.photo ?? "" });
  const [passwords, setPasswords] = useState(noPasswords);
  const [error, setError] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  const changing = Boolean(passwords.current || passwords.next || passwords.again);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      change({ photo: await readCover(file, 320) });
    } catch (problem) {
      toast.error(problem instanceof Error ? problem.message : "We couldn’t open that picture.");
    }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const problem =
      (!form.name.trim() && "Add your name.") ||
      (form.phone.trim() && !/^\+?[\d ]{10,17}$/.test(form.phone.trim()) && "Check your phone number, for example +234 801 234 5678.") ||
      (changing && !passwords.current && "Type your current password to change it.") ||
      (changing && passwords.next.length < 8 && "Use at least 8 characters for your new password.") ||
      (changing && passwords.next !== passwords.again && "The new passwords don’t match.") ||
      "";
    setError(problem);
    if (problem) return;
    try {
      dispatch(organizerActions.profileSaved(await saveProfile({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || undefined, photo: form.photo || undefined }, user, changing ? { current: passwords.current, next: passwords.next } : undefined)));
      setPasswords(noPasswords);
      toast.success(changing && live ? "Profile saved. Other devices were logged out." : changing ? "Profile saved. Passwords aren’t connected yet, so yours didn’t change." : "Profile saved");
    } catch (failed) {
      setError(failed instanceof Error ? failed.message : "We couldn’t save that. Try again.");
    }
  }

  return (
    <main className="flex-1 rounded-t-3xl bg-panel px-6 pt-6 pb-16 text-black lg:mx-20 lg:mb-14 lg:min-h-[56.8125rem] lg:flex-none lg:rounded-[2.5rem] lg:p-8">
      <Link href="/workspace" className="mb-4 flex w-fit items-center gap-1 font-medium hover:underline"><ArrowLeft2 size="1rem" /> Back</Link>
      <h1 className="text-[2rem] leading-none font-extrabold">Profile settings</h1>
      <form onSubmit={save} className="mt-6 lg:rounded-2xl lg:bg-white lg:p-6">
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-x-40">
          <section className="flex flex-col gap-6 rounded-2xl bg-white p-4 lg:p-0">
            <div><h2 className="text-xl leading-none font-semibold">Personal details</h2><p className="mt-2 text-sm font-light text-[#5c5c5c]">Your name, photo and contact details.</p></div>
            <div className="flex items-center gap-4">
              <Image src={form.photo || "/events/avatar-a.webp"} alt="Your photo" width={160} height={160} unoptimized={Boolean(form.photo)} className="size-20 rounded-full object-cover" />
              <label className="flex h-10 cursor-pointer items-center rounded-full border border-brand-200 px-5 text-sm font-medium text-brand transition focus-within:outline-2 focus-within:outline-brand hover:bg-brand-50">Change photo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ""; }} /></label>
              {form.photo && <button type="button" onClick={() => change({ photo: "" })} className="cursor-pointer text-sm font-medium text-danger hover:underline">Remove</button>}
            </div>
            <Text label="Full name" autoComplete="name" maxLength={60} value={form.name} onText={(name) => change({ name })} />
            <Text label="Email" type="email" autoComplete="email" value={form.email} readOnly={live} title={live ? "Your email can’t be changed yet" : undefined} onText={(email) => change({ email })} />
            <Text label="Phone number" type="tel" autoComplete="tel" required={false} value={form.phone} placeholder="+234 800 000 0000" onText={(phone) => change({ phone })} />
          </section>
          <section className="flex flex-col gap-6 rounded-2xl bg-white p-4 lg:p-0">
            {user.passwordless ? (
              <div><h2 className="text-xl leading-none font-semibold">Password</h2><p className="mt-2 text-sm leading-snug font-light text-[#5c5c5c]">You sign in with Google, so you don’t need a password. To add one, <Link href="/forgot-password" className="font-medium text-brand underline">ask for a password link</Link>.</p></div>
            ) : (
              <>
                <div><h2 className="text-xl leading-none font-semibold">Password</h2><p className="mt-2 text-sm font-light text-[#5c5c5c]">Use at least 8 characters. Leave these empty to keep your password.</p></div>
                <PreviewNote>Preview: accounts aren’t connected yet. Don’t type a real password.</PreviewNote>
                <Text label="Current password" type="password" autoComplete="current-password" required={false} value={passwords.current} onText={(current) => setPasswords({ ...passwords, current })} />
                <Text label="New password" type="password" autoComplete="new-password" required={false} value={passwords.next} placeholder="At least 8 characters" onText={(next) => setPasswords({ ...passwords, next })} />
                <Text label="Confirm new password" type="password" autoComplete="new-password" required={false} value={passwords.again} placeholder="Type it again" onText={(again) => setPasswords({ ...passwords, again })} />
              </>
            )}
            {live && (
              <div className="border-t border-line pt-6">
                <h2 className="text-xl leading-none font-semibold">Payout PIN</h2>
                <p className="mt-2 text-sm leading-snug font-light text-[#5c5c5c]">{user.pin ? "You type it to withdraw money and to change payout settings." : "Create 4 digits that protect your withdrawals and bank account."}</p>
                <button type="button" onClick={() => setPinOpen(true)} className="mt-4 h-10 cursor-pointer rounded-full border border-brand-200 px-5 text-sm font-medium text-brand transition hover:bg-brand-50">{user.pin ? "Change PIN" : "Create PIN"}</button>
              </div>
            )}
          </section>
        </div>
        {error && <p role="alert" className="mt-6 font-medium text-danger">{error}</p>}
        <button type="submit" className="mt-8 h-14 w-full cursor-pointer rounded-full bg-brand font-medium text-white transition hover:bg-brand-800 lg:w-60">Save Changes</button>
      </form>
      {pinOpen && <PinModal onClose={() => setPinOpen(false)} onDone={() => setPinOpen(false)} />}
    </main>
  );
}
