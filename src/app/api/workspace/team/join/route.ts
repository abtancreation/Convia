import { z } from "zod";
import { backend, fromOurSite, ip, member, reply } from "@/server/app";
import { limit } from "@/server/limits";
import { acceptInvite, readInvite } from "@/server/team";

const input = z.object({ key: z.string().min(1).max(100), accept: z.boolean() });

/** Shows what an invite is for, and accepts it when asked to. The key is in the body, so it stays out of logs. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { key, accept } = input.parse(await request.json());
    const { db } = backend();
    await limit(db, `join:${ip(request)}`, 100, 15);
    if (!accept) return readInvite(db, key);
    await acceptInvite(db, await member(db), key);
  });
