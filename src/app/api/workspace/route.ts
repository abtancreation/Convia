import { backend, member, reply } from "@/server/app";
import { moneySettings } from "@/server/banks";
import { loadWorkspace } from "@/server/events";

/** Everything the signed-in organizer manages. */
export const GET = () =>
  reply(async () => {
    const { db } = backend();
    const { id } = await member(db);
    const [events, money] = await Promise.all([loadWorkspace(db, id), moneySettings(db, id)]);
    return { events, ...money };
  });
