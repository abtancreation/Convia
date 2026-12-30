import { ZodError } from "zod";
import { connect, type Db } from "./db";
import type { Handlers } from "./jobs";
import { sendPayout } from "./payouts";
import { paystack, type Paystack } from "./paystack";
import { Problem } from "./problem";
import { sendRefund } from "./refunds";

type Backend = { db: Db; pay: Paystack; ticketSecret: string; site: string };
const shared = globalThis as { conviaDb?: Db };

/** Until the keys are added on Vercel, every endpoint says so and the website keeps its sample data. */
export function backend(): Backend {
  const { DATABASE_URL, PAYSTACK_SECRET_KEY, TICKET_SECRET, NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (!DATABASE_URL || !PAYSTACK_SECRET_KEY || !TICKET_SECRET) throw new Problem("The backend isn’t connected yet.", 503);
  shared.conviaDb ??= connect(DATABASE_URL, Number(process.env.DATABASE_POOL ?? 5));
  return {
    db: shared.conviaDb,
    pay: paystack(PAYSTACK_SECRET_KEY, process.env.PAYSTACK_URL),
    ticketSecret: TICKET_SECRET,
    site: NEXT_PUBLIC_SITE_URL ?? (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  };
}

/** Work this server can do. "email.tickets" joins when a sender is connected; until then it waits in line. */
export const handlers = ({ db, pay }: Backend): Handlers => ({
  "refund.send": ({ refund }) => sendRefund(db, pay, refund),
  "payout.send": ({ payout }) => sendPayout(db, pay, payout),
});

/** Runs an endpoint and turns anything that goes wrong into a clear answer. */
export async function reply(work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await work(), { headers });
  } catch (error) {
    if (error instanceof Problem) return Response.json({ error: error.message }, { status: error.status, headers });
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Some details are missing or not right." }, { status: 400, headers });
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers });
  }
}

export function bearer(request: Request): string {
  const [kind, token] = (request.headers.get("authorization") ?? "").split(" ");
  if (kind !== "Bearer" || !token) throw new Problem("Sign in first.", 401);
  return token;
}
