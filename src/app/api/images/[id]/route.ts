import { z } from "zod";
import { backend, reply } from "@/server/app";
import { one } from "@/server/db";
import { Problem } from "@/server/problem";

/** A picture. It never changes under the same address, so the CDN and the browser keep it. */
export async function GET(_: Request, { params }: RouteContext<"/api/images/[id]">) {
  let image: { type: string; bytes: Buffer } | undefined;
  const answer = await reply(async () => {
    const id = z.uuid().safeParse((await params).id);
    image = id.success ? await one(backend().db, "select type, bytes from images where id = $1", [id.data]) : undefined;
    if (!image) throw new Problem("We can’t find that picture.", 404);
  });
  if (!image) return answer;
  return new Response(new Uint8Array(image.bytes), {
    headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" },
  });
}
