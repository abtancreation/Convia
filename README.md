# Convia

Event ticketing for Africa: create events, sell tickets and check guests in.

Frontend: Next.js (App Router), React, TypeScript, Tailwind CSS, Redux Toolkit, Sonner.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Deploy

Vercel builds from `main`. Import the repo at vercel.com/new and keep the detected Next.js settings.
Set `NEXT_PUBLIC_SITE_URL` only if the site uses a different domain from the Vercel production one.

## Design

Figma: [CONVIA 2026](https://www.figma.com/design/kKTFDWDNTunWo5MG4eeRQf/CONVIA-2026). Colour tokens live in `src/app/globals.css`.

## Layout

| Folder | What is in it |
|---|---|
| `src/app` | Pages and route files |
| `src/components` | Shared UI and checkout |
| `src/services` | The only place that talks to data. Swap the samples for API calls here |
| `src/store` | Redux slices |
| `src/hooks` | Hooks over the store |
| `src/lib` | Pure rules: money, dates, ticket sales (tested) |
| `src/data` | Sample events (dated 2027 so checkout stays open) |

Sample events for each checkout state: `/events/detty-december-fest`, `/events/community-meetup` (free),
`/events/sold-out-night`, `/events/last-year-show` (sales ended). `CONVIA10` is a sample coupon.
"Proceed to Payment" opens a test window where you choose whether the payment goes through, waits or fails.
"Create an Event" starts at `/create`; drafts, sign-in and published events are samples kept in the browser tab too.
The organizer workspace is at `/workspace` and the door scanner at `/scan/[event]?at=[entry point]`. Its sample data is in `src/data/workspace.ts`,
and every total is counted from the guest list in `src/lib/workspace.ts`. Analytics are worked out in `src/lib/analytics.ts` and balances, fees and withdrawals in `src/lib/payouts.ts`. Paid sample orders join that list, so you can buy a ticket and scan it.
Orders live in the browser tab until the backend is connected; `src/services/orderService.ts` is the file to replace.

## Built so far

The marketing pages, event list and event page, checkout, tickets, accounts, event creation, the organizer
workspace, payouts, the check-in scanner, teams, emails and paid plans all run on the backend.

## Before launch

- Add the licensed fonts (Ganky, Satoshi); Manrope stands in for now.
- Have the terms, privacy and refund pages reviewed.
- Keep secret keys on the server. This repository is public.

## Logo animation and page transition

- `src/components/brand/ConviaMark.tsx` draws the mark from its parts. `play="loop"` is for loading, `play="once"` builds it and keeps it moving, and the default is the still logo.
- `src/components/brand/PageCurtain.tsx` plays it between pages. Links use it by themselves; from code, call `goTo("/path")` instead of `router.push`.
- `src/components/brand/curtain.ts` decides when it plays and how fast. Steps and tabs of the same page, the back button, and people who turned motion off skip it.
- `public/brand` holds looping SVGs for use outside the app.
- `src/components/brand/Intro.tsx` is the opening with the full logo: once per visit and at most once a day, skipped by a tap, and never on the scanner or a ticket link.

## Motion and backgrounds

- `src/lib/glow.ts` turns Figma's blurred circles into plain gradients; each page's glows are listed in `src/components/marketing/glows.ts` with the numbers from the file.
- `src/lib/jam.ts` moves the tickets on the home page: the pointer shoves them, they bump into each other and drift back.
- `ExpandingEvents` is the row of tickets that opens wide, `SwipeTickets` the phone version, and `SoldBar` the two-tone bar that fills when seen.
- Everything here stays still for people who turned motion off.

## Backend

The website runs on sample data until `DATABASE_URL`, `PAYSTACK_SECRET_KEY`, `TICKET_SECRET`, `RESEND_API_KEY` and `MAIL_FROM` are all set and the site is built again. `src/lib/live.ts` is the switch. Real accounts, publishing, public event pages, checkout, tickets, emails, the workspace, payouts and the scanner then turn on together.

- `db/migrations` is the database. Each production build on Vercel runs new files first; elsewhere use `npm run db:migrate`. Never edit one that has already run.
- `src/server` holds the rules, one file per subject: `accounts`, `events`, `images`, `mail`, `limits`, `orders`, `refunds`, `payouts`, `banks`, `webhooks`, `jobs`, `door`, `team`, `messages`, `google`. `manage` makes every change an organizer asks for and checks their role. `src/app/api` only passes requests to them.
- `src/lib/door.ts` is what a door phone decides by itself, with or without internet, and `src/hooks/useDoor.ts` connects it to the page. A staff link (`/scan/[event]#code`) works on 10 phones without an account. `public/scan-worker.js` lets the page open without internet once it has been opened with it.
- Money: organizers can withdraw part of their sales before the event has ended (`EARLY_SHARE` in `src/lib/payouts.ts`, sales older than a day, and only after agreeing to pay it back) and the rest afterwards, money owed for a cancelled event is held back from their other events, a withdrawal waits an hour so it can be cancelled, a bank account needs an emailed code, and a cancelled event refunds ticket prices without the service fee (`cancelEvent` in `src/server/refunds.ts` can include it).
- Teams: `src/lib/access.ts` lists the roles and what each one opens. The server checks them again and leaves out what a role may not see.
- Emails in bulk (`src/server/messages.ts`): a reminder the day before, a change of date, place or online link about 10 minutes after it is saved, sales to the owner at most hourly, and guest invites. They go out 100 at a time and carry on where they stopped. An organizer can invite 300 new people a day, and everyone can stop their invites. Tickets and invites share the same daily limit at Resend.
- Emails share one design (`src/server/mail.ts`). The ticket email carries the ticket as a PDF (`src/server/ticketPdf.ts`) and an add-to-calendar button (`src/lib/calendar.ts`).
- Plans: the limits are in `src/lib/plans.ts` and are enforced by `src/server/plans.ts`, never only in the browser. Pro is paid on Paystack for 30 days and does not renew by itself. When it ends, what exists keeps working and new extras are blocked. Business has no checkout yet: `update organizations set plan = 'business', plan_until = null where id = '<id>'`.
- Payout PIN (`src/server/pins.ts`): 4 digits, set with a code sent by email. Withdrawing, bank accounts and the payout schedule need it. Five wrong tries lock it until it is set again. Every such change is confirmed by email.
- Google sign-in shows once `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set and the site is built again. Its redirect address is `<site>/api/account/google/callback`.
- Refunds, transfers, emails and expired holds are handled once a minute while people use the site (`src/server/upkeep.ts`). A timer can also call `GET /api/jobs` with `Authorization: Bearer $CRON_SECRET`; add one before big events. `vercel.json` calls it once a day, which is the most the free plan allows.
- `TEST_DATABASE_URL=postgres://... npm test` runs the database tests; without it they are skipped.
- `npm run load:door -- http://localhost:3000` sends 20 events of 2,000 guests through the doors of a local test database. A commit with `[speed test]` in its message does the same with 1,000 guests each on the live site, and deletes them afterwards; read the answer in the build log.
