"use client";

import { Add, Money, SearchNormal1 } from "iconsax-reactjs";
import Image from "next/image";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { formatEventDate, formatShortTime } from "@/lib/dates";
import { balance, EARLY_SHARE, maskAccount, payoutStatus, timeLeft } from "@/lib/payouts";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { BankAccount, PayoutStatus } from "@/types";
import { BankModal, payoutLabel, PayoutModal, PayoutSettingsModal, WithdrawModal } from "./PayoutModals";
import { card, cardTitle, Chip, Empty, PAGE_SIZE, PageHeader, Pages, small, smallBrand, smallWhite, Table, viewLink } from "./ui";

type Open = { kind: "withdraw"; amount?: number } | { kind: "settings" } | { kind: "bank"; account?: BankAccount } | { kind: "payout"; id: string } | null;
const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;
const select = "h-10 cursor-pointer rounded-full bg-white px-4 text-sm lg:bg-panel";
const green = "cursor-pointer rounded-full bg-green font-medium text-black transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40";

export function Payouts() {
  const { work, now, slug, base, boss } = useWork();
  const { save, busy } = useChange();
  const [open, setOpen] = useState<Open>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | PayoutStatus>("");
  const [days, setDays] = useState("");
  const [page, setPage] = useState(1);
  const close = () => setOpen(null);
  const money = balance(work, now);
  const waiting = work.payouts.find((payout) => payoutStatus(payout, now) === "pending");
  const shown = open?.kind === "payout" ? work.payouts.find((payout) => payout.id === open.id) : undefined;
  const none = money.available === 0;

  async function cancel(id: string) {
    const failed = await save({ do: "payout.cancel", id }, workspaceActions.payoutCancelled({ slug, payoutId: id, at: new Date().toISOString() }));
    if (failed) toast.error(failed);
    else toast.success("Withdrawal cancelled. The money is available again.");
  }

  const found = useMemo(() => {
    const text = query.trim().toLowerCase();
    return work.payouts.filter((payout) => {
      if (status && payoutStatus(payout, now) !== status) return false;
      if (days && now - new Date(payout.requestedAt).getTime() > Number(days) * 86_400_000) return false;
      return !text || `${payout.id} ${payout.account.bank} ${payout.amount}`.toLowerCase().includes(text.replace(/[₦,]/g, ""));
    });
  }, [work.payouts, query, status, days, now]);

  const tiles = [
    { label: "Pending", value: money.processing, tone: "bg-[#fff6ef] text-[#b34d05]", hint: "On its way to your bank" },
    { label: "Total Earned", value: money.net, tone: "bg-[#f4fcdc] text-[#567119] max-lg:hidden", hint: "From this event" },
    { label: "Total Paid Out", value: money.paidOut, tone: "bg-cream text-[#756b5a]", hint: "Across this event" },
  ];
  const earnings: [string, string][] = [
    ["Ticket Sales", naira(money.sales)],
    ["Refunds", money.refunds ? `−${naira(money.refunds)}` : naira(0)],
    ["Convia Fees", "Paid by buyers"],
  ];

  return (
    <>
      <PageHeader title="Payouts" back={{ href: `${base}/more`, label: "Back to More" }}>
        {boss && <button type="button" className={smallBrand} onClick={() => setOpen({ kind: "settings" })}>Payout Settings</button>}
        {boss && <button type="button" className={smallWhite} onClick={() => setOpen({ kind: "bank" })}><Add size="1rem" /> Add Account</button>}
        <button type="button" disabled={none} className={`${small} ${green} max-lg:hidden`} onClick={() => setOpen({ kind: "withdraw" })}>Withdraw Funds</button>
      </PageHeader>

      <dl className="mt-8 grid grid-cols-2 gap-4 lg:mt-4 lg:grid-cols-4">
        <div className="col-span-2 flex min-h-[7.5rem] min-w-0 flex-col justify-center gap-4 rounded-lg bg-green-tint p-4 max-lg:p-5 lg:col-span-1">
          <dt className="leading-none text-[#0a7a3c]">Available to Withdraw</dt>
          <dd className="text-[2.25rem] leading-none font-semibold tracking-tight lg:text-[2rem]">{naira(money.available)}</dd>
          <button type="button" disabled={none} className={`${green} mt-2 h-12 lg:hidden`} onClick={() => setOpen({ kind: "withdraw" })}>Withdraw Funds</button>
        </div>
        {tiles.map(({ label, value, tone, hint }) => (
          <div key={label} className={`flex min-h-[6rem] min-w-0 flex-col justify-center gap-3 rounded-lg p-4 lg:min-h-[7.5rem] lg:gap-4 ${tone}`}>
            <dt className="leading-none">{label}</dt>
            <dd className="text-xl leading-none font-semibold tracking-tight text-black lg:text-[2rem]">{naira(value)}<span className="mt-2 block text-xs font-normal tracking-normal max-lg:hidden">{hint}</span></dd>
          </div>
        ))}
      </dl>

      {money.later > 0 && <p className="mt-4 rounded-lg bg-white p-4 leading-tight">You can withdraw up to {EARLY_SHARE * 100}% of your sales before the event ends. New sales count after a day. The other {naira(money.later)} opens on {formatEventDate(work.event.endsAt ?? work.event.startsAt)}, when your event ends.</p>}
      {money.debt > 0 && <p role="alert" className="mt-4 rounded-lg bg-[#fdeceb] p-4 leading-tight text-[#b3261e]">A cancelled event of yours owes {naira(money.debt)} for refunds, so we hold that back here until it is paid.</p>}
      {money.owed > 0 && <p role="alert" className="mt-4 rounded-lg bg-[#fdeceb] p-4 leading-tight text-[#b3261e]">You already withdrew {naira(money.owed)} that is needed for refunds. Convia will ask you to pay it back.</p>}

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6">
        <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
          {waiting && (
            <section aria-label="Withdrawal in progress" className="flex flex-col gap-4 rounded-2xl bg-[linear-gradient(to_right,#5a2899,#1e0d33)] p-5 text-white lg:h-32 lg:flex-row lg:items-center lg:gap-6 lg:p-6">
              <span aria-hidden className="hidden h-20 w-[4.95rem] shrink-0 overflow-hidden lg:block"><Image src="/landing/logo.svg" alt="" width={241} height={71} unoptimized className="h-full w-auto max-w-none" /></span>
              <div className="min-w-0 flex-1"><h2 className="text-xl leading-none font-semibold">Withdrawal Requested</h2><p className="mt-2 text-sm leading-tight font-light">Your withdrawal of <strong className="font-semibold">{naira(waiting.amount)}</strong> has been submitted.</p></div>
              <p className="text-sm leading-tight font-medium"><span className="mb-1 block text-xs font-light max-lg:hidden">Designated Account</span>{maskAccount(waiting.account)}<span className="max-lg:hidden"><br />{waiting.account.name}</span></p>
              <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end">
                <p className="text-sm tabular-nums">{timeLeft(waiting, now)} left</p>
                {waiting.sent ? <span className="text-sm font-light">On its way to your bank</span> : <button type="button" disabled={busy} className={smallWhite} onClick={() => cancel(waiting.id)}>Cancel Withdrawal</button>}
              </div>
            </section>
          )}
          <section className="min-w-0 max-lg:order-last lg:rounded-2xl lg:bg-white lg:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <h2 className="text-xl leading-none font-semibold lg:mr-auto lg:text-2xl lg:font-medium">Payout History</h2>
              {work.payouts.length > 0 && (
                <>
                  <label className="flex h-12 items-center gap-2 rounded-full border border-line bg-white px-5 focus-within:border-brand lg:h-[2.625rem] lg:w-80">
                    <SearchNormal1 size="1rem" className="shrink-0" /><span className="sr-only">Search payouts</span>
                    <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search payouts" className="w-full min-w-0 bg-transparent text-base font-light outline-none placeholder:text-[#767676] lg:text-sm" />
                  </label>
                  <div className="flex gap-2 lg:gap-3">
                    <select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value as PayoutStatus); setPage(1); }} className={select}><option value="">Statuses</option>{Object.entries(payoutLabel).map(([id, [, label]]) => <option key={id} value={id}>{label}</option>)}</select>
                    <select aria-label="Date" value={days} onChange={(event) => { setDays(event.target.value); setPage(1); }} className={select}><option value="">Date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select>
                  </div>
                </>
              )}
            </div>
            {work.payouts.length === 0 ? (
              <div className="max-lg:mt-4 max-lg:rounded-2xl max-lg:bg-white"><Empty icon={<Money size="1.75rem" />} title="No payouts yet" text="Your withdrawals will be listed here." /></div>
            ) : found.length === 0 ? (
              <p className="py-16 text-center font-light text-[#5c5c5c]">No payouts match.</p>
            ) : (
              <>
                <div className="mt-4 hidden lg:block">
                  <Table
                    label="Payouts"
                    head={["Payout ID", "Amount", "Destination", "Requested", "Status", "Actions"]}
                    rows={found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((payout) => {
                      const [tone, label] = payoutLabel[payoutStatus(payout, now)];
                      return { key: payout.id, cells: [payout.id, naira(payout.amount), payout.account.bank, formatShortTime(payout.requestedAt), <Chip key="status" tone={tone}>{label}</Chip>, <button key="view" type="button" aria-label={`View ${payout.id}`} className={viewLink} onClick={() => setOpen({ kind: "payout", id: payout.id })}>View</button>] };
                    })}
                  />
                </div>
                <ul className="mt-4 flex flex-col gap-4 lg:hidden">
                  {found.slice(0, page * PAGE_SIZE).map((payout) => {
                    const [tone, label] = payoutLabel[payoutStatus(payout, now)];
                    return (
                      <li key={payout.id}><button type="button" onClick={() => setOpen({ kind: "payout", id: payout.id })} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left"><span className="min-w-0"><strong className="block font-semibold">{naira(payout.amount)}</strong><span className="mt-1 block truncate text-sm text-[#5c5c5c]">{payout.id} · {payout.account.bank} · {formatShortTime(payout.requestedAt)}</span></span><Chip tone={tone}>{label}</Chip></button></li>
                    );
                  })}
                </ul>
                <Pages page={page} total={found.length} onPage={setPage} shown={page * PAGE_SIZE} onMore={() => setPage(page + 1)} />
              </>
            )}
          </section>
        </div>
        <section className={card}>
          <h2 className={`${cardTitle} max-lg:text-xl`}>Earnings Breakdown</h2>
          <dl className="mt-5">
            {earnings.map(([label, value]) => <div key={label} className="flex h-8 items-center justify-between"><dt>{label}</dt><dd className="text-sm font-light">{value}</dd></div>)}
            <div className="mt-3 flex items-center justify-between border-t border-line pt-4 font-semibold"><dt>Net Earnings</dt><dd>{naira(money.net)}</dd></div>
          </dl>
        </section>
      </div>

      {open?.kind === "withdraw" && <WithdrawModal amount={open.amount} onClose={close} onView={(id) => setOpen({ kind: "payout", id })} onAddAccount={() => setOpen({ kind: "bank" })} />}
      {open?.kind === "settings" && <PayoutSettingsModal onClose={close} onAdd={() => setOpen({ kind: "bank" })} onEdit={(account) => setOpen({ kind: "bank", account })} />}
      {open?.kind === "bank" && <BankModal account={open.account} onClose={close} />}
      {shown && <PayoutModal key={shown.id} payout={shown} onClose={close} onRetry={() => setOpen({ kind: "withdraw", amount: shown.amount })} onReview={() => setOpen({ kind: "settings" })} />}
    </>
  );
}
