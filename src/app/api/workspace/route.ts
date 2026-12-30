import { backend, member, reply } from "@/server/app";
import { loadWorkspace } from "@/server/events";

/** Everything the signed-in organizer manages. */
export const GET = () =>
  reply(async () => {
    const { db } = backend();
    return { events: await loadWorkspace(db, (await member(db)).id), accounts: [], schedule: "manual" };
  });
