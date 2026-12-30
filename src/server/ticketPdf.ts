import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { appendBezierCurve, clip, closePath, endPath, lineTo, moveTo, PDFDocument, popGraphicsState, pushGraphicsState, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { qrText } from "./codes";
import { many, one, type Db } from "./db";
import { Problem } from "./problem";

const asset = (name: string) => readFile(join(process.cwd(), "assets/ticket", name));
const WIDTH = 440;
const LEFT = 24;
const BOX = WIDTH - LEFT * 2;
const PAD = 32;
const black = rgb(0, 0, 0);
const grey = rgb(0.42, 0.42, 0.42);
const day = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "long", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" });

type Order = { event_id: string; reference: string; paid_at: Date; tier: string; title: string; starts_at: Date; ends_at: Date; venue: string; image: string | null };

/** Hausa letters the font lacks, as people type them without a Hausa keyboard. */
const plainer: Record<string, string> = { ɓ: "b", ɗ: "d", ƙ: "k", ƴ: "y", Ɓ: "B", Ɗ: "D", Ƙ: "K", Ƴ: "Y", "₦": "NGN " };

/** Keeps what the font can draw. An accent it doesn't have is dropped, but the letter stays. */
function writer(font: PDFFont) {
  const known = new Set(font.getCharacterSet());
  return (text: string) => [...text.normalize("NFC").replace(/\s+/g, " ")].map((c) => (known.has(c.codePointAt(0)!) ? c : (plainer[c] ?? c))).flatMap((c) => (c === "NGN " || known.has(c.codePointAt(0)!) ? [c] : [...c.normalize("NFD")].filter((part) => known.has(part.codePointAt(0)!) && !/\p{M}/u.test(part)))).join("").trim();
}

function wrap(text: string, font: PDFFont, size: number, width: number, most = 20): string[] {
  const fits = (line: string) => font.widthOfTextAtSize(line, size) <= width;
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(" ")) {
    if (line && !fits(`${line} ${word}`)) { lines.push(line); line = ""; }
    // Something without spaces, like a long email address, is cut where it has to be.
    while (!fits(word)) {
      let end = word.length - 1;
      while (end > 1 && !fits(word.slice(0, end))) end--;
      lines.push(word.slice(0, end));
      word = word.slice(end);
    }
    line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length > most ? [...lines.slice(0, most - 1), `${lines[most - 1].slice(0, -1)}…`] : lines;
}

/** The event's picture at the size the ticket shows it. A ticket without one is still a ticket. */
async function picture(db: Db, id: string | null): Promise<Buffer | null> {
  if (!id) return null;
  try {
    const saved = await one<{ bytes: Buffer }>(db, "select bytes from images where id = $1", [id]);
    if (!saved) return null;
    const { default: sharp } = await import("sharp");
    return await sharp(saved.bytes).rotate().resize(984, 436, { fit: "cover", position: "attention" }).jpeg({ quality: 82 }).toBuffer();
  } catch (error) {
    console.error("ticket picture", error);
    return null;
  }
}

/** Every ticket of a paid order, one on each page, drawn like the ticket on the site. */
export async function ticketPdf(db: Db, reference: string, ticketSecret: string): Promise<Uint8Array> {
  const order = await one<Order>(
    db, "select o.event_id, o.reference, o.paid_at, t.name as tier, e.title, e.starts_at, e.ends_at, e.details->>'venue' as venue, coalesce(e.details->>'wideId', e.details->>'coverId') as image from orders o join events e on e.id = o.event_id join ticket_types t on t.id = o.ticket_type_id where o.reference = $1 and o.status = 'paid'", [reference]);
  if (!order) throw new Problem("We can’t find that ticket.", 404);
  const tickets = await many<{ id: string; holder_name: string; holder_email: string }>(db, "select t.id, t.holder_name, t.holder_email from tickets t join orders o on o.id = t.order_id where o.reference = $1 and t.status = 'valid' order by t.created_at, t.id", [reference]);
  if (!tickets.length) throw new Problem("These tickets don’t work any more.", 410);

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regularFile, mediumFile, boldFile, logoFile, backFile, photoFile] = await Promise.all([asset("manrope-regular.ttf"), asset("manrope-medium.ttf"), asset("manrope-bold.ttf"), asset("logo.png"), asset("background.jpg"), picture(db, order.image)]);
  const [regular, medium, bold] = await Promise.all([regularFile, mediumFile, boldFile].map((file) => doc.embedFont(file, { subset: true })));
  const logo = await doc.embedPng(logoFile);
  const back = await doc.embedJpg(backFile);
  const photo = photoFile && (await doc.embedJpg(photoFile));
  const clean = writer(regular);
  const title = clean(order.title) || "Convia event";
  doc.setTitle(`Ticket: ${title}`);
  doc.setAuthor("Convia");
  doc.setCreator("Convia");

  for (const [index, ticket] of tickets.entries()) {
    const inner = BOX - PAD * 2;
    const titleLines = wrap(title, bold, 20, inner, 3);
    const rows = [
      ["Date", [clean(day.format(order.starts_at))]],
      ["Time", [`${clock.format(order.starts_at)} – ${clock.format(order.ends_at)}`]],
      ["Venue", [clean(order.venue)]],
      ["Attendee", [clean(ticket.holder_name), clean(ticket.holder_email)]],
      ["Ticket", [`${clean(order.tier).toUpperCase()}${tickets.length > 1 ? `  (${index + 1} of ${tickets.length})` : ""}`, `ID: ${ticket.id}`]],
    ].map(([label, values]) => ({ label: label as string, lines: (values as string[]).flatMap((value) => wrap(value, regular, 12, inner - 90, 4)) }));
    const line = 15;
    const rowsHigh = rows.reduce((sum, row) => sum + row.lines.length * line + 18, 0);
    const photoHigh = photo ? inner * (117 / 264) + 24 : 8;
    const top = PAD + 32 + photoHigh + 20 + titleLines.length * 23 + 16 + rowsHigh + 28;
    const code = 150;
    const high = top + code + 40;
    const height = high + 56 + 104;

    const page: PDFPage = doc.addPage([WIDTH, height]);
    page.drawImage(back, { x: 0, y: 0, width: WIDTH, height });
    // From here on, `y` counts down from the top of the white ticket.
    const from = height - 56;
    const notch = 24;
    const middle = top + code / 2;
    const r = 24;
    page.drawSvgPath(
      `M${r} 0H${BOX - r}A${r} ${r} 0 0 1 ${BOX} ${r}V${middle - notch}A${notch} ${notch} 0 0 0 ${BOX} ${middle + notch}V${high - r}A${r} ${r} 0 0 1 ${BOX - r} ${high}H${r}A${r} ${r} 0 0 1 0 ${high - r}V${middle + notch}A${notch} ${notch} 0 0 0 0 ${middle - notch}V${r}A${r} ${r} 0 0 1 ${r} 0Z`,
      { x: LEFT, y: from, color: rgb(1, 1, 1) });
    const x = LEFT + PAD;
    const write = (text: string, at: number, y: number, size: number, font = regular, color = black) => page.drawText(text, { x: at, y: from - y - size * 0.8, size, font, color });
    let y = PAD;
    page.drawImage(logo, { x, y: from - y - 32, width: 32 * (logo.width / logo.height), height: 32 });
    y += 32;
    if (photo) {
      const h = inner * (117 / 264);
      y += 24;
      // Only what is inside the rounded shape gets drawn.
      page.pushOperators(pushGraphicsState());
      page.pushOperators(...corners(x, from - y, inner, h, 16), clip(), endPath());
      page.drawImage(photo, { x, y: from - y - h, width: inner, height: h });
      page.pushOperators(popGraphicsState());
      y += h;
    } else y += 8;
    y += 20;
    for (const text of titleLines) { write(text, x, y, 20, bold); y += 23; }
    y += 16;
    for (const [i, row] of rows.entries()) {
      if (i) page.drawLine({ start: { x, y: from - y }, end: { x: x + inner, y: from - y }, thickness: 0.6, color: rgb(0.85, 0.85, 0.85) });
      y += 9;
      write(row.label, x, y + 2, 12, regular, grey);
      for (const text of row.lines) { write(text, x + inner - regular.widthOfTextAtSize(text, 12), y + 2, 12); y += line; }
      y += 9;
    }

    const qr = QRCode.create(qrText(ticket.id, ticketSecret), { errorCorrectionLevel: "M" }).modules;
    const dot = code / qr.size;
    let shape = "";
    for (let row = 0; row < qr.size; row++) {
      for (let col = 0; col < qr.size; col++) {
        if (!qr.get(row, col)) continue;
        let end = col;
        while (end + 1 < qr.size && qr.get(row, end + 1)) end++;
        shape += `M${col} ${row}H${end + 1}V${row + 1}H${col}Z`;
        col = end;
      }
    }
    page.drawSvgPath(shape, { x: x + 6, y: from - top, scale: dot, color: black });
    const right = x + 6 + code + 22;
    let at = top + 4;
    for (const text of ["Scan this code", "at the entrance."]) { write(text, right, at, 12); at += 15; }
    at += 12;
    write("ORDER", right, at, 12, medium);
    at += 16;
    for (const text of wrap(order.reference, medium, 11, BOX - PAD - (right - LEFT))) { write(text, right, at, 11, medium); at += 14; }
    at += 12;
    write("Purchased", right, at, 10, regular, grey);
    at += 14;
    write(clean(day.format(order.paid_at)), right, at, 11);

    const centre = (text: string, below: number, size: number, font: PDFFont) => page.drawText(text, { x: (WIDTH - font.widthOfTextAtSize(text, size)) / 2, y: from - high - below, size, font, color: rgb(1, 1, 1) });
    centre("Your event. Your experience.", 46, 18, bold);
    centre("Have your QR code ready at entry. Don’t share this page.", 70, 12, regular);
  }
  return doc.save();
}

/** The outline of a rounded rectangle in the PDF's own drawing words, used to cut the picture. */
function corners(x: number, top: number, w: number, h: number, r: number) {
  const k = r * 0.5523;
  const [l, t, rt, b] = [x, top, x + w, top - h];
  return [
    moveTo(l + r, t), lineTo(rt - r, t), appendBezierCurve(rt - r + k, t, rt, t - r + k, rt, t - r), lineTo(rt, b + r), appendBezierCurve(rt, b + r - k, rt - r + k, b, rt - r, b),
    lineTo(l + r, b), appendBezierCurve(l + r - k, b, l, b + r - k, l, b + r), lineTo(l, t - r), appendBezierCurve(l, t - r + k, l + r - k, t, l + r, t), closePath(),
  ];
}
