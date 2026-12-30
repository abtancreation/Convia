import { after } from "next/server";
import { backend, fromOurSite, handlers, mailer, member, reply, visitor } from "@/server/app";
import { runJobs } from "@/server/jobs";
import { savePin, startPin } from "@/server/pins";

/** Emails the code that is needed to set a payout PIN. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    await startPin(app.db, mailer(app), await member(app.db));
  });
export const PUT = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    await savePin(app.db, await member(app.db), await request.json());
    after(() => runJobs(app.db, handlers(app)));
    return visitor(app.db);
  });
