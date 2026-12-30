import { backend, ip, reply } from "@/server/app";
import { limit } from "@/server/limits";
import { ticketPdf } from "@/server/ticketPdf";

/** The tickets as a PDF. Like the ticket page, whoever knows the long, random reference can open it. */
export const GET = async (request: Request, { params }: RouteContext<"/api/orders/[reference]/ticket.pdf">) => {
  let file: Uint8Array | undefined;
  const { reference } = await params;
  const answer = await reply(async () => {
    const { db, ticketSecret } = backend();
    await limit(db, `pdf:${ip(request)}`, 300, 15);
    file = await ticketPdf(db, reference, ticketSecret);
  });
  if (!file) return answer;
  return new Response(Buffer.from(file), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="convia-ticket-${reference.replace(/[^\w-]/g, "")}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
};
