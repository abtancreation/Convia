import { after } from "next/server";
import { backend, fromOurSite, handlers, member, reply } from "@/server/app";
import { runJobs } from "@/server/jobs";
import { buyPro, checkPlan, readPlan } from "@/server/plans";

/** The plan someone is on. With a payment's reference, it first looks whether that went through. */
export const GET = (request: Request) =>
  reply(async () => {
    const app = backend();
    const user = await member(app.db);
    const reference = new URL(request.url).searchParams.get("reference");
    if (!reference) return readPlan(app.db, user.id);
    const info = await checkPlan(app.db, app.pay, user.id, reference.slice(0, 60));
    if (info.paid) after(() => runJobs(app.db, handlers(app)));
    return info;
  });

/** Opens a payment for Pro. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db, pay, site } = backend();
    return buyPro(db, pay, await member(db), site);
  });
