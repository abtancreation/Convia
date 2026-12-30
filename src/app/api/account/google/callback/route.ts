import { redirect } from "next/navigation";
import { logInWithGoogle } from "@/server/accounts";
import { backend, googleApp, startSession, takeTrip } from "@/server/app";
import { endTrip } from "@/server/google";
import { Problem } from "@/server/problem";

/** Where Google sends the visitor back. The page after this goes on with what they were doing. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const trip = await takeTrip();
  const next = trip?.next ? `next=${trip.next}` : "";
  let to = `/google?${next}`;
  try {
    const { db, site } = backend();
    const user = await endTrip(googleApp(), site, trip, { code: params.get("code"), state: params.get("state") });
    await startSession(await logInWithGoogle(db, user));
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    // Choosing "Cancel" at Google isn't a problem to report.
    const problem = params.get("error") === "access_denied" ? "" : error instanceof Problem && error.status === 409 ? "problem=taken" : "problem=google";
    to = `/login?${[next, problem].filter(Boolean).join("&")}`;
  }
  redirect(to);
}
