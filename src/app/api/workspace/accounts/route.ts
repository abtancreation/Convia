import { after } from "next/server";
import { z } from "zod";
import { runJobs } from "@/server/jobs";
import { backend, fromOurSite, handlers, mailer, member, reply } from "@/server/app";
import { confirmAccount, listBanks, moneySettings, removeAccount, setSchedule, startAccount } from "@/server/banks";

/** The banks money can be sent to. */
export const GET = () =>
  reply(async () => {
    const { db, pay } = backend();
    await member(db);
    return listBanks(pay);
  });

const change = (request: Request, work: (app: ReturnType<typeof backend>, user: Awaited<ReturnType<typeof member>>, input: unknown) => Promise<unknown>) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    const user = await member(app.db);
    const answer = (await work(app, user, await request.json())) ?? (await moneySettings(app.db, user.id));
    after(() => runJobs(app.db, handlers(app)));
    return answer;
  });

/** Checks an account with its bank and emails a code. */
export const POST = (request: Request) => change(request, (app, user, input) => startAccount(app.db, app.pay, mailer(app), user, input));
/** Adds the account once the code is right. */
export const PUT = (request: Request) => change(request, (app, user, input) => confirmAccount(app.db, user.id, input));
export const DELETE = (request: Request) => change(request, (app, user, input) => {
  const { id, pin } = z.object({ id: z.uuid(), pin: z.string().max(10).optional() }).parse(input);
  return removeAccount(app.db, user.id, id, pin);
});
/** Chooses between withdrawing by hand and automatically. */
export const PATCH = (request: Request) => change(request, (app, user, input) => {
  const { schedule, team, pin } = z.object({ schedule: z.unknown(), team: z.uuid().optional(), pin: z.string().max(10).optional() }).parse(input);
  return setSchedule(app.db, user.id, schedule, team, pin);
});
