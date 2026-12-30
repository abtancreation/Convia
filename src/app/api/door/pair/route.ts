import { z } from "zod";
import { backend, reply } from "@/server/app";
import { pairPhone } from "@/server/door";

/** Connects a phone to an entry point with the organizer's one-time code. */
export const POST = (request: Request) =>
  reply(async () => {
    const { code } = z.object({ code: z.string().min(4).max(20) }).parse(await request.json());
    return pairPhone(backend().db, code);
  });
