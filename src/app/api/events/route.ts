import { revalidateTag } from "next/cache";
import { backend, fromOurSite, member, reply } from "@/server/app";
import { publishEvent } from "@/server/events";

/** Publishes a finished event. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db } = backend();
    const event = await publishEvent(db, await member(db), await request.json());
    // Shows it on the site straight away instead of when the short memory runs out.
    revalidateTag("events", { expire: 0 });
    return event;
  });
