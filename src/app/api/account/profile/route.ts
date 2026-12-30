import { saveProfile } from "@/server/accounts";
import { backend, fromOurSite, member, reply, startSession } from "@/server/app";

export const PUT = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db } = backend();
    const { user, session } = await saveProfile(db, (await member(db)).id, await request.json());
    if (session) await startSession(session);
    return user;
  });
