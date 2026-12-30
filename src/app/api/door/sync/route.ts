import { backend, bearer, reply } from "@/server/app";
import { sync } from "@/server/door";

/** A phone sends its scans and hears who went in at the other doors. */
export const POST = (request: Request) =>
  reply(async () => {
    const { db, ticketSecret } = backend();
    return sync(db, bearer(request), ticketSecret, await request.json());
  });
