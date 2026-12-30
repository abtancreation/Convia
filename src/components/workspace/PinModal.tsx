"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Text } from "@/components/ui/light-form";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { savePin, startPin } from "@/services/authService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { Modal, wideBrand, wideSoft } from "./ui";

const digits = (text: string) => text.replace(/\D/g, "");

function Pin({ label, value, onText, autoFocus }: { label: string; value: string; onText: (text: string) => void; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="mb-3 block leading-none">{label}</span>
      {/* Not a password field: browsers would offer to save it. The dots come from the style. */}
      <input
        autoFocus={autoFocus} inputMode="numeric" autoComplete="off" name="payout-pin" required maxLength={4} value={value} onChange={(event) => onText(digits(event.target.value))} placeholder="••••"
        className="pin-dots h-16 w-full rounded border border-[#d8d8d8] text-center text-[2rem] tracking-[0.6em] indent-[0.6em] outline-none placeholder:text-[#d8d8d8] focus:border-brand"
      />
    </label>
  );
}

/**
 * Asks for the payout PIN and hands it to `run`, which answers with what went wrong, or null. Someone
 * without a PIN creates one first, with a code sent to their email. Without `run` it only sets the PIN.
 */
export function PinModal({ intro, action = "Confirm", run, onClose, onDone }: { intro?: string; action?: string; run?: (pin: string) => Promise<string | null>; onClose: () => void; onDone?: () => void }) {
  const user = useAppSelector((state) => state.organizer.user);
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<"ask" | "start" | "create">(run && user?.pin ? "ask" : "start");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const errorLine = error && <p role="alert" className="leading-tight font-medium text-danger">{error}</p>;

  const submit = (work: () => Promise<string | null | void>) => async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    const problem = await work().catch((failed: Error) => failed.message);
    if (problem) setError(problem);
    setBusy(false);
  };
  const use = async (typed: string) => {
    const problem = await run!(typed);
    if (problem) setPin("");
    else onDone?.();
    return problem;
  };
  const send = submit(async () => {
    await startPin();
    setStep("create");
  });
  const create = submit(async () => {
    if (pin.length !== 4) return "Use 4 digits for your PIN.";
    if (pin !== again) return "The two PINs don’t match.";
    dispatch(organizerActions.profileSaved(await savePin(code, pin)));
    toast.success("Payout PIN saved");
    if (!run) return void onDone?.();
    // They came here to do something, so go on with it.
    const problem = await use(pin);
    if (problem) setStep("ask");
    return problem;
  });

  if (step === "ask") {
    return (
      <Modal key="ask" title="Enter your PIN" intro={intro ?? "Your 4-digit payout PIN."} onClose={onClose}>
        <form onSubmit={submit(() => (pin.length === 4 ? use(pin) : Promise.resolve("Your PIN has 4 digits.")))} className="flex flex-col gap-6">
          <Pin label="Payout PIN" value={pin} autoFocus onText={(text) => { setPin(text); setError(""); }} />
          {errorLine}
          <button type="button" onClick={() => { setStep("start"); setPin(""); setError(""); }} className="w-fit cursor-pointer text-sm font-medium text-brand hover:underline">Forgot PIN?</button>
          <div className="mt-2 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Cancel</button><button type="submit" disabled={busy} className={wideBrand}>{busy ? "Checking…" : action}</button></div>
        </form>
      </Modal>
    );
  }
  if (step === "start") {
    return (
      <Modal key="start" title={user?.pin ? "Change your payout PIN" : "Create a payout PIN"} intro="It protects your money, even if someone gets into your account." onClose={onClose}>
        <p className="leading-snug font-light">You’ll type these 4 digits to withdraw money and to change your bank account or payout settings. First we send a code to <strong className="font-medium break-words">{user?.email}</strong>.</p>
        <div className="mt-6">{errorLine}</div>
        <div className="mt-8 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Cancel</button><button type="button" disabled={busy} className={wideBrand} onClick={() => send()}>{busy ? "Sending…" : "Send code"}</button></div>
      </Modal>
    );
  }
  return (
    <Modal key="create" title={user?.pin ? "Change your payout PIN" : "Create a payout PIN"} intro="Check your email for the code." onClose={onClose}>
      <form onSubmit={create} className="flex flex-col gap-6">
        <Text label="Code from your email" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder="123456" onText={(text) => { setCode(digits(text)); setError(""); }} />
        <Pin label="New PIN" value={pin} onText={(text) => { setPin(text); setError(""); }} />
        <Pin label="Type it again" value={again} onText={(text) => { setAgain(text); setError(""); }} />
        {errorLine}
        <button type="button" disabled={busy} onClick={() => send()} className="w-fit cursor-pointer text-sm font-medium text-brand hover:underline">Send a new code</button>
        <button type="submit" disabled={busy} className={wideBrand}>{busy ? "Saving…" : "Save PIN"}</button>
      </form>
    </Modal>
  );
}
