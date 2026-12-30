import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { backend, fromOurSite, handlers, member, reply } from "@/server/app";
import { eventChanges } from "@/server/events";
import { runJobs } from "@/server/jobs";
import { changeEvent, managedEvent } from "@/server/manage";

type Context = RouteContext<"/api/workspace/events/[slug]">;
const since = (request: Request) => z.iso.datetime({ offset: true }).optional().parse(new URL(request.url).searchParams.get("since") ?? undefined);

/** What changed in one event since the page last looked. */
export const GET = (request: Request, { params }: Context) =>
  reply(async () => {
    const { db } = backend();
    const event = await managedEvent(db, (await member(db)).id, (await params).slug);
    return eventChanges(db, event.id, since(request), event.role);
  });

/** Makes one change, then answers with the event as it is now. */
export const POST = (request: Request, { params }: Context) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    const { eventId, role, link, invited } = await changeEvent(app.db, await member(app.db), (await params).slug, await request.json());
    revalidateTag("events", { expire: 0 });
    // Refunds and emails start now instead of at the next round.
    after(() => runJobs(app.db, handlers(app)));
    return { ...(await eventChanges(app.db, eventId, since(request), role)), link, invited };
  });
