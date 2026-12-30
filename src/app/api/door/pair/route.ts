import { z } from "zod";
import { backend, ip, reply } from "@/server/app";
import { pairPhone } from "@/server/door";
import { limit } from "@/server/limits";

/** Connects a phone to an entry point with the organizer's one-time code. */
export const POST = (request: Request) =>
  reply(async () => {
    const { code } = z.object({ code: z.string().min(4).max(20) }).parse(await request.json());
    const { db } = backend();
    await limit(db, `pair:${ip(request)}`, 100, 15);
    return pairPhone(db, code);
  });
