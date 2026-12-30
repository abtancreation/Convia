import { after } from "next/server";
import { askForReset, resetPassword } from "@/server/accounts";
import { backend, fromOurSite, ip, mailer, reply } from "@/server/app";
import { limit } from "@/server/limits";

/** Asks for a reset link. Answers the same, and just as fast, whether or not the account exists. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    const mail = mailer(app);
    const input = await request.json();
    await limit(app.db, `reset:ip:${ip(request)}`, 200, 60);
    await limit(app.db, `reset:${String(input?.email).toLowerCase().slice(0, 200)}`, 5, 60);
    after(() => askForReset(app.db, mail, input, app.site).catch(console.error));
  });

/** Sets the new password with the key from the link. */
export const PUT = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    await resetPassword(backend().db, await request.json());
  });
