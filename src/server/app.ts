import { cookies } from "next/headers";
import { after } from "next/server";
import { ZodError } from "zod";
import { connect, type Db } from "./db";
import { SESSION_DAYS, whoIs, type Account } from "./accounts";
import type { GoogleApp, Trip } from "./google";
import type { Handlers } from "./jobs";
import { resend, resendMany, type BulkMailer, type Mailer } from "./mail";
import { emailSales, mailHolders, mailInvites, writeChange } from "./messages";
import { emailCancelled, emailMoney, emailPayout, emailPayoutDone, emailSecurity } from "./notices";
import { emailTickets } from "./orders";
import { sendPayout } from "./payouts";
import { emailPlan } from "./plans";
import { paystack, type Paystack } from "./paystack";
import { Problem } from "./problem";
import { sendRefund } from "./refunds";
import { isDue, runUpkeep } from "./upkeep";

type Backend = { db: Db; pay: Paystack; mail: Mailer | null; bulk: BulkMailer | null; ticketSecret: string; site: string };
const shared = globalThis as { conviaDb?: Db };

/** Until the keys are added on Vercel, every endpoint says so and the website keeps its sample data. */
export function backend(): Backend {
  const { DATABASE_URL, PAYSTACK_SECRET_KEY, TICKET_SECRET, RESEND_API_KEY, MAIL_FROM, NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (!DATABASE_URL || !PAYSTACK_SECRET_KEY || !TICKET_SECRET) throw new Problem("The backend isn’t connected yet.", 503);
  shared.conviaDb ??= connect(DATABASE_URL, Number(process.env.DATABASE_POOL ?? 5));
  const site = NEXT_PUBLIC_SITE_URL ?? (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  const sender = RESEND_API_KEY && MAIL_FROM ? { apiKey: RESEND_API_KEY, from: MAIL_FROM, site, base: process.env.RESEND_URL } : null;
  return {
    db: shared.conviaDb,
    pay: paystack(PAYSTACK_SECRET_KEY, process.env.PAYSTACK_URL),
    mail: sender && resend(sender),
    bulk: sender && resendMany(sender),
    ticketSecret: TICKET_SECRET,
    site,
  };
}

/** For anything that can't be done without email. */
export function mailer({ mail }: Backend): Mailer {
  if (!mail) throw new Problem("Email isn’t connected yet.", 503);
  return mail;
}

/** Work this server can do. Ticket emails wait in line until a sender is connected. */
export const handlers = ({ db, pay, mail, bulk, ticketSecret, site }: Backend): Handlers => ({
  ...(mail && {
    "email.tickets": ({ order }) => emailTickets(db, mail, order, { site, ticketSecret }),
    "email.cancelled": ({ order }) => emailCancelled(db, mail, order, site),
    "email.payout": ({ payout }) => emailPayout(db, mail, payout, site),
    "email.payout-done": ({ payout }) => emailPayoutDone(db, mail, payout, site),
    "email.security": (payload) => emailSecurity(db, mail, payload, site),
    "email.money": (payload) => emailMoney(db, mail, payload, site),
    "email.plan": (payload) => emailPlan(db, mail, payload, site),
    "email.sales": ({ event }) => emailSales(db, mail, event, site),
  }),
  ...(bulk && {
    "mail.change": (payload) => writeChange(db, payload),
    "mail.holders": (payload) => mailHolders(db, bulk, payload, site),
    "mail.invites": (payload) => mailInvites(db, bulk, payload, site),
  }),
  "refund.send": ({ refund }) => sendRefund(db, pay, refund),
  "payout.send": ({ payout }) => sendPayout(db, pay, payout),
});

let lastUpkeep = 0;

/** After an answer has gone out, does the every-minute work if nobody has done it in the last minute. */
export function upkeep(app: Backend): void {
  if (Date.now() - lastUpkeep < 60_000) return;
  lastUpkeep = Date.now();
  after(async () => {
    try {
      if (await isDue(app.db)) await runUpkeep(app.db, app.pay, handlers(app));
    } catch (error) {
      console.error("upkeep", error);
    }
  });
}

/** Runs an endpoint and turns anything that goes wrong into a clear answer. */
export async function reply(work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json((await work()) ?? { ok: true }, { headers });
  } catch (error) {
    if (error instanceof Problem) return Response.json({ error: error.message }, { status: error.status, headers });
    if (error instanceof ZodError || error instanceof SyntaxError) {
      // Our own messages are written for people; the library's are not.
      const own = error instanceof ZodError ? error.issues.map((issue) => issue.message).find((message) => /^(Use|Check) /.test(message)) : undefined;
      return Response.json({ error: own ?? "Some details are missing or not right." }, { status: 400, headers });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers });
  }
}

export function bearer(request: Request): string {
  const [kind, token] = (request.headers.get("authorization") ?? "").split(" ");
  if (kind !== "Bearer" || !token) throw new Problem("Sign in first.", 401);
  return token;
}

const SESSION = "convia_session";
const SIGNUP = "convia_signup";
const GOOGLE = "convia_google";
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES, path: "/" } as const;

/** The visitor's address, as Vercel reports it. */
export const ip = (request: Request) => request.headers.get("x-real-ip") ?? "unknown";

/** Refuses a change that another website is trying to make with someone's login. */
export function fromOurSite(request: Request): void {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) throw new Problem("Not allowed.", 403);
}

export async function startSession(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION, token, { ...cookieOptions, maxAge: SESSION_DAYS * 86_400 });
  jar.delete(SIGNUP);
}
export async function endSession(): Promise<string | undefined> {
  const jar = await cookies();
  const token = jar.get(SESSION)?.value;
  jar.delete(SESSION);
  return token;
}
export const keepSignupKey = async (key: string) => { (await cookies()).set(SIGNUP, key, { ...cookieOptions, maxAge: 1800 }); };
export const signupKey = async () => (await cookies()).get(SIGNUP)?.value ?? "";

/** The keys from Google Cloud, if they were added. */
export function googleApp(): GoogleApp {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_URL } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) throw new Problem("Google sign-in isn’t connected yet.", 503);
  return { id: GOOGLE_CLIENT_ID, secret: GOOGLE_CLIENT_SECRET, url: GOOGLE_URL };
}
export const keepTrip = async (trip: Trip) => { (await cookies()).set(GOOGLE, JSON.stringify(trip), { ...cookieOptions, path: "/api/account/google", maxAge: 600 }); };
/** Reads the trip and forgets it, so an answer from Google works once. */
export async function takeTrip(): Promise<Trip | null> {
  const jar = await cookies();
  const kept = jar.get(GOOGLE)?.value;
  jar.set(GOOGLE, "", { ...cookieOptions, path: "/api/account/google", maxAge: 0 });
  try { return kept ? (JSON.parse(kept) as Trip) : null; } catch { return null; }
}

export const visitor = async (db: Db): Promise<Account | null> => whoIs(db, (await cookies()).get(SESSION)?.value);
export async function member(db: Db): Promise<Account> {
  const user = await visitor(db);
  if (!user) throw new Problem("Log in first.", 401);
  return user;
}
