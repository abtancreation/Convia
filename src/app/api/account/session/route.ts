import { logIn, logOut } from "@/server/accounts";
import { backend, endSession, fromOurSite, ip, reply, startSession, visitor } from "@/server/app";

/** Who is logged in, or null. */
export const GET = () => reply(async () => ({ user: await visitor(backend().db) }));

export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { user, session } = await logIn(backend().db, await request.json(), ip(request));
    await startSession(session);
    return user;
  });

export const DELETE = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db } = backend();
    const token = await endSession();
    if (token) await logOut(db, token);
  });
