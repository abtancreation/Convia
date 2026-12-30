import { backend, reply } from "@/server/app";

export const dynamic = "force-dynamic";

export const GET = () =>
  reply(async () => {
    const start = Date.now();
    await backend().db.query("select 1");
    return { ok: true, databaseMs: Date.now() - start };
  });
