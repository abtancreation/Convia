import { backend, bearer, handlers, reply } from "@/server/app";
import { sha256 } from "@/server/codes";
import { Problem } from "@/server/problem";
import { runUpkeep } from "@/server/upkeep";

/** For an outside timer. Without one, the site does the same work itself while people use it. */
export const GET = (request: Request) =>
  reply(async () => {
    const app = backend();
    const secret = process.env.CRON_SECRET;
    if (!secret || !sha256(bearer(request)).equals(sha256(secret))) throw new Problem("Not allowed.", 401);
    return runUpkeep(app.db, app.pay, handlers(app));
  });
