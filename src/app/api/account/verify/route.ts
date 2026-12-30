import { z } from "zod";
import { verifySignUp } from "@/server/accounts";
import { backend, fromOurSite, reply, signupKey, startSession } from "@/server/app";

export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { code } = z.object({ code: z.string().max(20) }).parse(await request.json());
    const { user, session } = await verifySignUp(backend().db, await signupKey(), code);
    await startSession(session);
    return user;
  });
