import { includes, limits, PLAN_DAYS, planName, PRO_PRICE, upgradeText, type Feature, type Plan } from "../lib/plans";
import { newReference } from "./codes";
import { many, one, tx, type Db, type Runner } from "./db";
import { addJob } from "./jobs";
import { limit } from "./limits";
import type { Mailer } from "./mail";
import type { Payment, Paystack } from "./paystack";
import { Problem } from "./problem";

/** A plan that has run out counts as Free. `o` is the organization. */
export const planSql = "case when o.plan_until is null or o.plan_until > now() then o.plan else 'free' end";

export const planOf = async (db: Runner, organizationId: string): Promise<Plan> =>
  (await one<{ plan: Plan }>(db, `select ${planSql} as plan from organizations o where id = $1`, [organizationId]))!.plan;
export const planOfEvent = async (db: Runner, eventId: string): Promise<Plan> =>
  (await one<{ plan: Plan }>(db, `select ${planSql} as plan from organizations o join events e on e.organization_id = o.id where e.id = $1`, [eventId]))!.plan;

/** Stops what the plan doesn't include. What someone already has keeps working when their plan ends. */
export function needPlan(plan: Plan, feature: Feature, used = 0): void {
  if (!includes(plan, feature, used)) throw new Problem(limits[plan][feature] && plan !== "free" && feature !== "events" ? "That’s the most your plan allows." : upgradeText[feature], 402);
}

type User = { id: string; name: string; email: string };
const ownOrg = (db: Runner, userId: string) => one<{ id: string; plan: Plan; until: Date | null }>(
  db, `select o.id, ${planSql} as plan, o.plan_until as until from organizations o join members m on m.organization_id = o.id where m.user_id = $1 and m.role = 'owner' limit 1`, [userId]);

export type PlanInfo = { plan: Plan; until?: string; events: number };
export async function readPlan(db: Db, userId: string): Promise<PlanInfo> {
  const org = await ownOrg(db, userId);
  if (!org) throw new Problem("We can’t find your account.", 404);
  const events = await one<{ count: number }>(db, "select count(*)::int as count from events where organization_id = $1 and status = 'published' and ends_at > now()", [org.id]);
  return { plan: org.plan, events: events!.count, ...(org.plan !== "free" && org.until && { until: org.until.toISOString() }) };
}

/** Opens a payment for 30 days of Pro. Nothing is charged again by itself. */
export async function buyPro(db: Db, pay: Paystack, user: User, site: string): Promise<{ url: string }> {
  await limit(db, `plan:${user.id}`, 20, 60);
  const org = await ownOrg(db, user.id);
  if (!org) throw new Problem("We can’t find your account.", 404);
  if (org.plan === "business") throw new Problem("You’re on Business, which already includes everything in Pro.", 409);
  const reference = newReference("PLN");
  await db.query("insert into plan_payments (reference, organization_id, user_id, plan, amount) values ($1, $2, $3, 'pro', $4)", [reference, org.id, user.id, PRO_PRICE * 100]);
  return pay.startPayment({ reference, email: user.email, amount: PRO_PRICE * 100, returnTo: `${site}/workspace/plan`, metadata: { plan: "pro" } }).catch((error) => {
    console.error("plan payment", error);
    throw new Problem("We couldn’t reach Paystack. Please try again.", 502);
  });
}

/** Adds the days once a payment is real. Hearing about it twice changes nothing. */
export async function settlePlan(db: Db, payment: Payment): Promise<boolean> {
  if (payment.status !== "success" || payment.currency !== "NGN") return false;
  return tx(db, async (t) => {
    const row = await one<{ id: string; organization_id: string; plan: Plan; amount: number; status: string }>(t, "select id, organization_id, plan, amount, status from plan_payments where reference = $1 for update", [payment.reference]);
    if (!row) return false;
    if (row.status === "paid") return true;
    if (payment.amount < row.amount) throw new Error(`Plan payment ${payment.reference} is short: ${payment.amount} of ${row.amount}`);
    // Paying early adds the days to the end.
    const org = await one<{ until: Date }>(
      t, "update organizations set plan_until = greatest(now(), case when plan = $2 then coalesce(plan_until, now()) else now() end) + make_interval(days => $3), plan = $2 where id = $1 and plan <> 'business' returning plan_until as until", [row.organization_id, row.plan, PLAN_DAYS]);
    await t.query("update plan_payments set status = 'paid', paid_at = now(), until = $2 where id = $1", [row.id, org?.until ?? null]);
    await addJob(t, "email.plan", `paid:${payment.reference}`, { org: row.organization_id, about: "paid", reference: payment.reference });
    return true;
  });
}

/** For someone who just came back from paying, in case Paystack's own message is slower. */
export async function checkPlan(db: Db, pay: Paystack, userId: string, reference: string): Promise<PlanInfo & { paid: boolean }> {
  const mine = await one(db, "select 1 from plan_payments p join members m on m.organization_id = p.organization_id and m.user_id = $2 and m.role = 'owner' where p.reference = $1", [reference, userId]);
  const payment = mine ? await pay.findPayment(reference) : null;
  const paid = payment ? await settlePlan(db, payment) : false;
  return { ...(await readPlan(db, userId)), paid };
}

/** Warns owners three days before their plan ends. */
export async function queuePlanWarnings(db: Db): Promise<number> {
  return tx(db, async (t) => {
    const due = await many<{ id: string; plan_until: Date }>(t, "update organizations set plan_warned = plan_until where plan <> 'free' and plan_until between now() and now() + interval '3 days' and plan_warned is distinct from plan_until returning id, plan_until");
    for (const { id, plan_until } of due) await addJob(t, "email.plan", `ending:${id}:${plan_until.getTime()}`, { org: id, about: "ending" });
    return due.length;
  });
}

const date = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "long", year: "numeric" });
export async function emailPlan(db: Db, mail: Mailer, { org, about, reference }: Record<string, string>, site: string): Promise<void> {
  const row = await one<{ plan: Plan; plan_until: Date | null; name: string; email: string }>(
    db, "select o.plan, o.plan_until, u.name, u.email from organizations o join members m on m.organization_id = o.id and m.role = 'owner' join users u on u.id = m.user_id where o.id = $1 limit 1", [org]);
  if (!row?.plan_until) return;
  const name = planName[row.plan];
  const until = date.format(row.plan_until);
  const button = { label: about === "paid" ? "See my plan" : `Keep ${name}`, url: `${site}/workspace/plan` };
  if (about === "paid") {
    const paid = await one<{ amount: number }>(db, "select amount from plan_payments where reference = $1", [reference]);
    return mail({ to: row.email, subject: `You’re on Convia ${name}`, title: `Welcome to ${name}`, lines: [`Hi ${row.name}, thank you. Everything in ${name} is open for your events.`], facts: [["Paid", `₦${((paid?.amount ?? 0) / 100).toLocaleString("en-NG")}`], ["Until", until], ["Reference", reference]], button, note: "It won’t renew by itself. We’ll email you before it ends." }, `plan-${reference}`);
  }
  if (row.plan_until <= new Date()) return;
  await mail({ to: row.email, subject: `Your ${name} plan ends on ${until}`, lines: [`Hi ${row.name}, your ${name} plan ends on ${until}. Pay for another ${PLAN_DAYS} days to keep it.`, "If you don’t, your events and everything in them keep working, but you can’t add new Pro things until you upgrade again."], button }, `plan-ending-${org}-${row.plan_until.getTime()}`);
}
