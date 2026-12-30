import { z } from "zod";
import { backend, ip, reply } from "@/server/app";
import { limit } from "@/server/limits";
import { optOut } from "@/server/messages";

/** Used by our page and by the unsubscribe button in mail apps, so it takes requests from anywhere. */
export const POST = (request: Request) =>
  reply(async () => {
    const key = z.string().min(1).max(100).parse(new URL(request.url).searchParams.get("k"));
    const { db } = backend();
    await limit(db, `optout:${ip(request)}`, 200, 15);
    return optOut(db, key);
  });
