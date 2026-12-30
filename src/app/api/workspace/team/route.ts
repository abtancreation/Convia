import { backend, fromOurSite, mailer, member, reply } from "@/server/app";
import { changeMember, invite, readTeam, removeFromTeam } from "@/server/team";

/** The team someone runs, with its open invites. */
export const GET = (request: Request) =>
  reply(async () => {
    const { db } = backend();
    return readTeam(db, (await member(db)).id, new URL(request.url).searchParams.get("team") ?? undefined);
  });
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    return invite(app.db, mailer(app), await member(app.db), await request.json(), app.site);
  });
export const PATCH = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db } = backend();
    await changeMember(db, (await member(db)).id, await request.json());
  });
export const DELETE = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const { db } = backend();
    await removeFromTeam(db, (await member(db)).id, await request.json());
  });
