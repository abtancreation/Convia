import { redirect } from "next/navigation";
import { readNext } from "@/lib/next";
import { backend, googleApp, ip, keepTrip } from "@/server/app";
import { startTrip } from "@/server/google";
import { limit } from "@/server/limits";
import { Problem } from "@/server/problem";

/** Sends the visitor to Google. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  let to: string;
  try {
    const { db, site } = backend();
    const app = googleApp();
    await limit(db, `google:${ip(request)}`, 300, 15);
    if (request.headers.get("host") !== new URL(site).host) {
      // Google only sends people back to our main address, so they need to leave from there too.
      to = `${site}/api/account/google${url.search}`;
    } else {
      const start = startTrip(app, site, readNext({ next: url.searchParams.get("next") }));
      await keepTrip(start.trip);
      to = start.url;
    }
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    to = "/login?problem=google";
  }
  redirect(to);
}
