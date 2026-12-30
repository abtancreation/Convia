import { z } from "zod";
import { backend, fromOurSite, mailer, member, reply } from "@/server/app";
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
    return (await work(app, user, await request.json())) ?? moneySettings(app.db, user.id);
  });

/** Checks an account with its bank and emails a code. */
export const POST = (request: Request) => change(request, (app, user, input) => startAccount(app.db, app.pay, mailer(app), user, input));
/** Adds the account once the code is right. */
export const PUT = (request: Request) => change(request, (app, user, input) => confirmAccount(app.db, user.id, input));
export const DELETE = (request: Request) => change(request, (app, user, input) => removeAccount(app.db, user.id, z.object({ id: z.uuid() }).parse(input).id));
/** Chooses between withdrawing by hand and automatically. */
export const PATCH = (request: Request) => change(request, (app, user, input) => {
  const { schedule, team } = z.object({ schedule: z.unknown(), team: z.uuid().optional() }).parse(input);
  return setSchedule(app.db, user.id, schedule, team);
});
