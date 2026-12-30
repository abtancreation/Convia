import { signUp } from "@/server/accounts";
import { backend, fromOurSite, ip, keepSignupKey, mailer, reply } from "@/server/app";

/** Emails a code. The account exists only once the code comes back. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    const { key } = await signUp(app.db, mailer(app), await request.json(), app.site, ip(request));
    await keepSignupKey(key);
  });
