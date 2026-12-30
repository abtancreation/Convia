import { calendarFile } from "@/lib/calendar";
import { backend, reply } from "@/server/app";
import { mailEvent } from "@/server/cards";
import { one } from "@/server/db";
import { Problem } from "@/server/problem";

/** The event for Apple, Outlook and other calendars. Only from a paid order, because it can hold the meeting link. */
export const GET = async (_: Request, { params }: RouteContext<"/api/orders/[reference]/event.ics">) => {
  let file = "";
  const { reference } = await params;
  const answer = await reply(async () => {
    const { db, site } = backend();
    const order = await one<{ event_id: string }>(db, "select event_id from orders where reference = $1 and status = 'paid'", [reference]);
    if (!order) throw new Problem("We can’t find that ticket.", 404);
    file = calendarFile((await mailEvent(db, order.event_id, site)).calendar);
  });
  return file ? new Response(file, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="convia-event.ics"', "Cache-Control": "private, no-store" } }) : answer;
};
