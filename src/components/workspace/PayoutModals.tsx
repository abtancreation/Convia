"use client";

import type { UnknownAction } from "@reduxjs/toolkit";
import { DocumentDownload, Trash } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { PreviewNote } from "@/components/PreviewNote";
import { digits, grouped, Select, Text } from "@/components/ui/light-form";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { formatEventDate } from "@/lib/dates";
import { printTable } from "@/lib/download";
import { live } from "@/lib/live";
import { balance, banks, maskAccount, nextPayoutId, PAYOUT_HOURS, payoutStatus, transferFee, withdrawProblem } from "@/lib/payouts";
import { confirmAccount, listBanks, removeAccount, saveSchedule, startAccount } from "@/services/workspaceService";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { BankAccount, Payout, PayoutSchedule, PayoutStatus } from "@/types";
import { PinModal } from "./PinModal";
import { Chip, type ChipTone, Modal, smallBrand, wideBrand, wideSoft } from "./ui";

/** The accounts of this event's own team. Someone can belong to several. */
function useAccounts() {
  const { work } = useWork();
  const accounts = useAppSelector((state) => state.workspace.accounts);
  return work.team ? accounts.filter((account) => account.team === work.team) : accounts;
}

const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;
const errorText = "leading-tight font-medium text-danger";
export const payoutLabel: Record<PayoutStatus, [ChipTone, string]> = { paid: ["green", "Paid"], pending: ["yellow", "Pending"], failed: ["red", "Failed"], cancelled: ["grey", "Cancelled"] };

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 rounded-lg bg-panel p-4 lg:p-6"><p className="text-sm leading-none font-light">{label}</p><div className="mt-3 leading-tight font-medium break-words">{children}</div></div>;
}
const AccountTile = ({ account }: { account: BankAccount }) => <Tile label="Bank account">{maskAccount(account)}<span className="block">{account.name}</span></Tile>;

/** Amount, then a check of the fee, then the request itself. */
export function WithdrawModal({ amount: start, onClose, onView, onAddAccount }: { amount?: number; onClose: () => void; onView: (id: string) => void; onAddAccount: () => void }) {
  const { work, now, slug } = useWork();
  const { save, busy } = useChange();
  const accounts = useAccounts();
  const { boss } = useWork();
  const { available } = balance(work, now);
  const [step, setStep] = useState<"amount" | "confirm" | "pin" | "done">("amount");
  const [text, setText] = useState(start ? String(Math.min(start, available)) : "");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const account = accounts.find((item) => item.id === accountId);
  const amount = Number(text);
  /** Before the event has ended, the money may still be needed for refunds. */
  const early = live && now < new Date(work.event.endsAt ?? work.event.startsAt).getTime();
  const fee = transferFee(amount);

  if (!account) {
    return (
      <Modal title="Withdraw Funds" onClose={onClose}>
        <p className="font-light">{boss ? "Add the bank account you want your money sent to first." : "The owner has to add a bank account first."}</p>
        {boss && <button type="button" className={`${wideBrand} mt-8`} onClick={onAddAccount}>Add Bank Account</button>}
      </Modal>
    );
  }

  function check(event: FormEvent) {
    event.preventDefault();
    const problem = withdrawProblem(amount, available) ?? "";
    setError(problem);
    if (!problem) setStep("confirm");
  }
  /** `pin` is only for real money. */
  async function confirm(pin?: string): Promise<string | null> {
    const next = nextPayoutId(work.payouts);
    const failed = await save(
      { do: "payout.request", amount, accountId, agreed: early ? agreed : undefined, pin },
      workspaceActions.payoutRequested({ slug, payout: { id: next, amount, fee, account: account!, status: "pending", requestedAt: new Date().toISOString() } }),
    );
    if (failed) return failed;
    if (!live) setId(next);
    setStep("done");
    return null;
  }
  const arrival = <Tile label="Estimated arrival">{PAYOUT_HOURS} hours</Tile>;
  const big = "flex items-baseline gap-3 border-b border-line pb-3 text-4xl leading-none font-light";

  if (step === "pin") return <PinModal intro={`To send ${naira(amount - fee)} to ${account.bank} •••• ${account.last4}.`} action="Withdraw" run={confirm} onClose={onClose} />;
  if (step === "done") {
    return (
      <Modal key="done" title="Withdrawal Requested" intro={`Your withdrawal of ${naira(amount)} has been submitted.`} onClose={onClose}>
        <Image src="/events/logo-purple.svg" alt="" width={189} height={57} unoptimized className="mx-auto mb-8 size-24 object-cover object-left" />
        <div className="grid grid-cols-2 gap-4"><AccountTile account={account} />{arrival}</div>
        <div className="mt-4"><PreviewNote>Preview: no money moves until payouts are connected.</PreviewNote></div>
        {live && <p className="mt-4 text-sm leading-tight font-light">The money leaves in about an hour. Until then you can cancel, and we’ve emailed you in case this wasn’t you.</p>}
        <div className="mt-8 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Close</button><button type="button" className={wideBrand} onClick={() => onView(id || work.payouts[0].id)}>View Payout</button></div>
      </Modal>
    );
  }
  if (step === "confirm") {
    return (
      <Modal key="confirm" title="Confirm Withdrawal" intro="You’re about to withdraw:" onClose={onClose}>
        <p className="mb-3 leading-none">Amount</p>
        <p className={big}><span className="text-[#7a7a7a]">₦</span>{amount.toLocaleString("en-NG")}</p>
        <dl className="mt-6 grid grid-cols-2 gap-4">
          <div><dt className="mb-2 leading-none">Processing fee</dt><dd className="flex h-14 items-center rounded border border-[#d8d8d8] px-4 text-lg font-light">{naira(fee)}</dd></div>
          <div><dt className="mb-2 leading-none">You’ll receive</dt><dd className="flex h-14 items-center rounded border border-[#d8d8d8] px-4 text-lg font-medium">{naira(amount - fee)}</dd></div>
        </dl>
        <p className="mt-2 text-sm font-light text-[#5c5c5c]">The bank transfer fee, with stamp duty from ₦10,000 up.</p>
        <div className="mt-6 grid grid-cols-2 gap-4"><AccountTile account={account} />{arrival}</div>
        {early && (
          <label className="mt-6 flex cursor-pointer gap-3 rounded-lg bg-yellow-tint p-4 text-sm leading-snug text-[#645116]">
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>If this event is cancelled, I will pay this money back so buyers can be refunded, as the <Link href="/terms" target="_blank" className="font-medium underline">terms</Link> say.</span>
          </label>
        )}
        <div className="mt-8 grid grid-cols-[2fr_3fr] gap-4"><button type="button" className={wideSoft} onClick={() => setStep("amount")}>Go Back</button><button type="button" disabled={busy || (early && !agreed)} className={wideBrand} onClick={() => (live ? setStep("pin") : void confirm())} aria-label="Confirm Withdrawal">{busy ? "Sending…" : "Confirm"}</button></div>
      </Modal>
    );
  }
  return (
    <Modal key="amount" title="Withdraw Funds" onClose={onClose}>
      <form onSubmit={check}>
        <div className="rounded-lg bg-green-tint p-4"><p className="leading-none text-[#0a7a3c]">Available to Withdraw</p><p className="mt-4 text-[2rem] leading-none font-semibold">{naira(available)}</p></div>
        <div className="mt-8">
          <span className="mb-3 flex items-center justify-between leading-none">Amount<button type="button" className="-my-2 cursor-pointer py-2 text-sm font-medium text-brand" onClick={() => setText(String(available))}>Withdraw all</button></span>
          <span className={`${big} focus-within:border-brand`}><span aria-hidden className="text-[#7a7a7a]">₦</span><input inputMode="numeric" aria-label="Amount" autoComplete="off" value={grouped(text)} onChange={(event) => { setText(digits(event.target.value)); setError(""); }} placeholder="0" className="w-full min-w-0 bg-transparent outline-none placeholder:text-[#8c8c8c]" /></span>
        </div>
        {error && <p role="alert" className={`mt-3 ${errorText}`}>{error}</p>}
        {accounts.length > 1 && (
          <div className="mt-6"><Select label="Send to" value={accountId} onText={setAccountId}>{accounts.map((item) => <option key={item.id} value={item.id}>{maskAccount(item)}</option>)}</Select></div>
        )}
        <div className="mt-6 grid grid-cols-2 gap-4"><AccountTile account={account} />{arrival}</div>
        <div className="mt-8 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Cancel</button><button type="submit" className={wideBrand}>Continue</button></div>
      </form>
    </Modal>
  );
}

/** One payout's details, or what went wrong with it. */
export function PayoutModal({ payout, onClose, onRetry, onReview }: { payout: Payout; onClose: () => void; onRetry: () => void; onReview: () => void }) {
  const { work, now } = useWork();
  const status = payoutStatus(payout, now);
  const [tone, label] = payoutLabel[status];

  if (status === "failed") {
    return (
      <Modal title="Payout failed" intro={`Your ${naira(payout.amount)} payout could not be completed.`} onClose={onClose}>
        <p className="rounded-lg bg-[#fdeceb] p-4 leading-tight text-[#b3261e]">{payout.reason}</p>
        <div className="mt-4 grid grid-cols-2 gap-4"><AccountTile account={payout.account} /><Tile label="Requested">{formatEventDate(payout.requestedAt)}</Tile></div>
        <p className="mt-4 text-sm font-light">The money is back in your available balance.</p>
        <div className="mt-8 grid gap-3 lg:grid-cols-2 lg:gap-4"><button type="button" className={wideSoft} onClick={onReview}>Review Bank Account</button><button type="button" className={wideBrand} onClick={onRetry}>Try again</button></div>
      </Modal>
    );
  }

  const settled = payout.settledAt ?? new Date(new Date(payout.requestedAt).getTime() + PAYOUT_HOURS * 3_600_000).toISOString();
  const rows: [string, string][] = [
    ["Amount", naira(payout.amount)],
    ["Processing fee", naira(payout.fee)],
    [status === "paid" ? "You received" : "You receive", naira(payout.amount - payout.fee)],
    ["Destination", maskAccount(payout.account)],
    ["Requested", formatEventDate(payout.requestedAt)],
  ];
  if (status === "paid") rows.push(["Paid", formatEventDate(settled)]);
  const steps = status === "cancelled"
    ? [["Requested", formatEventDate(payout.requestedAt), true], ["Cancelled", formatEventDate(settled), true]] as const
    : [["Requested", formatEventDate(payout.requestedAt), true], ["Processing", status === "paid" ? "Sent to the bank" : "Your bank usually receives it within a day", true], ["Paid", status === "paid" ? formatEventDate(settled) : `Expected ${formatEventDate(settled)}`, status === "paid"]] as const;

  return (
    <Modal title="Payout" onClose={onClose}>
      <dl className="divide-y divide-line">
        <div className="flex items-center justify-between py-4 first:pt-0"><dt className="font-light">Status</dt><dd><Chip tone={tone}>{label}</Chip></dd></div>
        {rows.map(([name, value]) => <div key={name} className="flex justify-between gap-6 py-4"><dt className="font-light">{name}</dt><dd className="text-right">{value}</dd></div>)}
      </dl>
      <section className="mt-6 rounded-2xl bg-panel p-6">
        <h3 className="text-2xl leading-none font-medium">Payout Timeline</h3>
        <ol className="mt-6">
          {steps.map(([name, detail, done]) => (
            <li key={name} className={`relative pb-6 pl-7 last:pb-0 before:absolute before:top-0.5 before:left-0 before:size-3 before:rounded-full after:absolute after:top-4 after:bottom-0 after:left-[0.3125rem] after:w-px after:bg-[#c9c9c9] last:after:hidden ${done ? "before:bg-brand" : "before:bg-[#a0a0a0]"}`}>
              <p className="leading-tight font-medium">{name}</p><p className="mt-1 text-sm leading-tight font-light">{detail}</p>
            </li>
          ))}
        </ol>
      </section>
      {status === "paid" && (
        <button type="button" className={`${wideBrand} mt-8`} onClick={() => printTable(`Convia payout receipt ${payout.id}`, [["Payout", payout.id], ["Event", work.event.title], ...rows, ["Account name", payout.account.name], ...(live ? [] : [["Note", "Sample receipt. No money was moved."] as [string, string]])])}>
          <DocumentDownload size="1.25rem" /> Download Receipt
        </button>
      )}
    </Modal>
  );
}

/** Adds or changes a real bank account. The bank tells us the name, and an emailed code proves it's the owner. */
function RealBankModal({ account, onClose }: { account?: BankAccount; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const { work } = useWork();
  const email = useAppSelector((state) => state.organizer.user?.email);
  const [list, setList] = useState<{ code: string; name: string }[]>([]);
  const [number, setNumber] = useState("");
  const [bank, setBank] = useState("");
  const [asking, setAsking] = useState(false);
  const [check, setCheck] = useState<{ id: string; name: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = account ? "Edit Bank Account" : "Add Bank Account";

  useEffect(() => {
    let active = true;
    listBanks().then((banks) => active && setList(banks), () => active && setError("We couldn’t load the list of banks. Close this and try again."));
    return () => { active = false; };
  }, []);

  const run = (work: () => Promise<void>) => async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const start = run(async () => {
    if (!/^\d{10}$/.test(number)) throw new Error("A Nigerian account number has 10 digits.");
    setAsking(true);
  });
  const look = (pin: string) => startAccount(number, bank, account?.id, work.team, pin).then((found) => { setCheck(found); setAsking(false); return null; }, (problem: Error) => {
    // Only a problem with the PIN stays there; the others are about the account.
    if (/PIN/.test(problem.message)) return problem.message;
    setError(problem.message);
    setAsking(false);
    return null;
  });
  const confirm = run(async () => {
    dispatch(workspaceActions.moneySet(await confirmAccount(check!.id, code)));
    toast.success(account ? "Bank account updated" : "Bank account added");
    onClose();
  });
  const buttons = (label: string) => <div className="mt-2 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Cancel</button><button type="submit" disabled={busy} className={wideBrand}>{busy ? "Checking…" : label}</button></div>;

  if (asking) return <PinModal intro="To change where your money goes." action="Continue" run={look} onClose={() => setAsking(false)} />;
  if (check) {
    return (
      <Modal key="code" title={title} intro="For your security, verify it’s you before we send money here." onClose={onClose}>
        <form onSubmit={confirm} className="flex flex-col gap-6">
          <Tile label="Account name at the bank">{check.name}<span className="block font-light">{list.find((item) => item.code === bank)?.name} •••• {number.slice(-4)}</span></Tile>
          <p className="font-light">Not the right name? Cancel and check the number. If it is right, type the code we sent to <strong className="font-medium break-words">{email}</strong>.</p>
          <Text label="Enter verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder="123456" onText={(text) => { setCode(text.replace(/\D/g, "")); setError(""); }} />
          {error && <p role="alert" className={errorText}>{error}</p>}
          {buttons("Confirm")}
        </form>
      </Modal>
    );
  }
  return (
    <Modal key="details" title={title} intro="Where your ticket money should be sent." onClose={onClose}>
      <form onSubmit={start} className="flex flex-col gap-6">
        <Text label="Account Number" inputMode="numeric" autoComplete="off" maxLength={10} value={number} placeholder={account ? `•••• •• ${account.last4}` : "0123456789"} onText={(text) => { setNumber(text.replace(/\D/g, "")); setError(""); }} />
        <Select label="Bank" value={bank} onText={setBank}>
          <option value="" disabled>{list.length ? "Select bank" : "Loading banks…"}</option>
          {list.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </Select>
        <p className="text-sm font-light">We only keep the last 4 digits.</p>
        {error && <p role="alert" className={errorText}>{error}</p>}
        {buttons("Continue")}
      </form>
    </Modal>
  );
}

export const BankModal = (props: { account?: BankAccount; onClose: () => void }) => (live ? <RealBankModal {...props} /> : <SampleBankModal {...props} />);

/** The sample version. Adds a bank account. Changing one also asks for a code, because that is how payouts get stolen. */
function SampleBankModal({ account, onClose }: { account?: BankAccount; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const accounts = useAppSelector((state) => state.workspace.accounts);
  const user = useAppSelector((state) => state.organizer.user);
  const [form, setForm] = useState({ number: "", bank: account?.bank ?? "", name: account?.name ?? "" });
  const [step, setStep] = useState<"details" | "code">("details");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });

  function save() {
    const last4 = form.number.slice(-4);
    if (accounts.some((other) => other.id !== account?.id && other.bank === form.bank && other.last4 === last4)) {
      setStep("details");
      setError("You already added that account.");
      return;
    }
    dispatch(workspaceActions.accountSaved({ id: account?.id ?? `bank-${Date.now().toString(36)}`, bank: form.bank, last4, name: form.name.trim() }));
    toast.success(account ? "Bank account updated" : "Bank account added");
    onClose();
  }
  function next(event: FormEvent) {
    event.preventDefault();
    const problem = !/^\d{10}$/.test(form.number) ? "A Nigerian account number has 10 digits." : !form.name.trim() ? "Add the name on the account." : "";
    setError(problem);
    if (problem) return;
    if (account) setStep("code");
    else save();
  }
  function verify(event: FormEvent) {
    event.preventDefault();
    if (/^\d{6}$/.test(code)) save();
    else setError("The code has 6 digits.");
  }
  const buttons = <div className="mt-2 grid grid-cols-2 gap-4"><button type="button" className={wideSoft} onClick={onClose}>Cancel</button><button type="submit" className={wideBrand}>Continue</button></div>;

  if (step === "code") {
    return (
      <Modal key="code" title="Edit Bank Account" intro="For your security, verify it’s you before changing where your money goes." onClose={onClose}>
        <form onSubmit={verify} className="flex flex-col gap-6">
          <p className="font-light">We’d send a code to <strong className="font-medium break-words">{user?.email}</strong>.</p>
          <PreviewNote always>Preview: no email was sent. Type any 6 digits.</PreviewNote>
          <Text label="Enter verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder="123456" onText={(text) => { setCode(text.replace(/\D/g, "")); setError(""); }} />
          {error && <p role="alert" className={errorText}>{error}</p>}
          {buttons}
        </form>
      </Modal>
    );
  }
  return (
    <Modal key="details" title={account ? "Edit Bank Account" : "Add Bank Account"} intro="Where your ticket money should be sent." onClose={onClose}>
      <form onSubmit={next} className="flex flex-col gap-6">
        <PreviewNote always>Preview: don’t use a real account number. Only the last 4 digits are kept, in this browser tab.</PreviewNote>
        <Text label="Account Number" inputMode="numeric" autoComplete="off" maxLength={10} value={form.number} placeholder={account ? `•••• •• ${account.last4}` : "0123456789"} onText={(text) => change({ number: text.replace(/\D/g, "") })} />
        <Select label="Bank" value={form.bank} onText={(bank) => change({ bank })}>
          <option value="" disabled>Select bank</option>
          {banks.map((bank) => <option key={bank}>{bank}</option>)}
        </Select>
        <Text label="Account Name" autoComplete="off" value={form.name} maxLength={60} placeholder="Name on the account" onText={(name) => change({ name })} />
        {error && <p role="alert" className={errorText}>{error}</p>}
        {buttons}
      </form>
    </Modal>
  );
}

const schedules: [PayoutSchedule, string, string][] = [
  ["manual", "Manual", "Withdraw whenever funds are available."],
  ["automatic", "Automatic", live ? "Sent to your first account after your event ends." : "Automatically transfer available funds."],
];

export function PayoutSettingsModal({ onClose, onEdit, onAdd }: { onClose: () => void; onEdit: (account: BankAccount) => void; onAdd: () => void }) {
  const dispatch = useAppDispatch();
  const { work } = useWork();
  const accounts = useAccounts();
  const everyday = useAppSelector((state) => state.workspace.schedule);
  const schedule = work.schedule ?? everyday;
  const name = useId();
  const [choice, setChoice] = useState(schedule);
  /** A change that waits for the PIN. */
  const [asking, setAsking] = useState<{ intro: string; work: (pin: string) => ReturnType<typeof saveSchedule>; done: () => void } | null>(null);

  function change(intro: string, work: (pin: string) => ReturnType<typeof saveSchedule>, sample: UnknownAction, done: () => void) {
    if (live) return setAsking({ intro, work, done });
    dispatch(sample);
    done();
  }
  const remove = (account: BankAccount) => change(`To remove ${maskAccount(account)}.`, (pin) => removeAccount(account.id, pin), workspaceActions.accountRemoved(account.id), () => toast.success("Bank account removed"));
  function save() {
    if (choice === schedule) return onClose();
    change("To change your payout schedule.", (pin) => saveSchedule(choice, work.team, pin), workspaceActions.scheduleSet(choice), () => {
      if (work.team) dispatch(workspaceActions.teamScheduleSet({ team: work.team, schedule: choice }));
      toast.success("Payout settings saved");
      onClose();
    });
  }
  if (asking) {
    return (
      <PinModal
        intro={asking.intro} onClose={() => setAsking(null)} onDone={() => { setAsking(null); asking.done(); }}
        run={(pin) => asking.work(pin).then((money) => { dispatch(workspaceActions.moneySet(money)); return null; }, (problem: Error) => problem.message)}
      />
    );
  }

  return (
    <Modal title="Payout Settings" intro="Add, manage or remove accounts." onClose={onClose}>
      <ul className="flex flex-col gap-3">
        {accounts.map((account) => (
          <li key={account.id} className="rounded-lg bg-panel p-4">
            <div className="flex items-start justify-between gap-4">
              <p className="leading-tight font-medium"><span className="mb-2 block text-sm font-light text-[#5c5c5c]">Bank account</span>{maskAccount(account)}<span className="block">{account.name}</span></p>
              <button type="button" aria-label={`Remove ${maskAccount(account)}`} onClick={() => remove(account)} className="-m-2 cursor-pointer p-2 text-[#5c5c5c] hover:text-danger"><Trash size="1.25rem" /></button>
            </div>
            <button type="button" className={`${smallBrand} mt-3 ml-auto`} onClick={() => onEdit(account)}>Edit Bank Account</button>
          </li>
        ))}
      </ul>
      <button type="button" className={`${wideSoft} mt-3`} onClick={onAdd}>Add Bank Account</button>
      <fieldset className="mt-6 rounded-2xl bg-panel p-4">
        <legend className="float-left mb-4 leading-none font-medium">Payout Schedule</legend>
        <div className="clear-both flex flex-col gap-2">
          {schedules.map(([id, label, detail]) => (
            <label key={id} className="flex cursor-pointer gap-2 rounded-lg p-4 has-checked:bg-white">
              <input type="radio" name={name} checked={choice === id} onChange={() => setChoice(id)} className="mt-px size-4 accent-brand" />
              <span className="leading-tight font-medium">{label}<span className="mt-1 block text-sm font-light">{detail}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-8 grid grid-cols-2 gap-4">
        <button type="button" className={wideSoft} onClick={onClose}>Cancel</button>
        <button type="button" className={wideBrand} onClick={save}>Save</button>
      </div>
    </Modal>
  );
}
