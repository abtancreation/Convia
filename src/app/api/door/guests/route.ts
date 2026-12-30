import { z } from "zod";
import { backend, bearer, reply } from "@/server/app";
import { guestList } from "@/server/door";

/** The guest list a phone keeps, so it can work without internet. `since` asks only for changes. */
export const GET = (request: Request) =>
  reply(async () => {
    const { db, ticketSecret } = backend();
    const since = z.iso.datetime({ offset: true }).optional().parse(new URL(request.url).searchParams.get("since") ?? undefined);
    return guestList(db, bearer(request), ticketSecret, since);
  });
