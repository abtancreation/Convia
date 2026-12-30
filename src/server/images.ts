import { one, type Runner } from "./db";
import { Problem } from "./problem";

const starts: [type: string, test: (b: Buffer) => boolean][] = [
  ["image/jpeg", (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))],
  ["image/png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ["image/webp", (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP"],
];

export const imageUrl = (id: string) => `/api/images/${id}`;

/** Saves a picture sent as a data URL. What it is gets decided by its contents, not by what the browser says. */
export async function saveImage(db: Runner, userId: string, dataUrl: string): Promise<string> {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  const type = starts.find(([, test]) => test(bytes))?.[0];
  if (!type) throw new Problem("Use a JPG, PNG or WebP picture.");
  if (bytes.length > 2_000_000) throw new Problem("That picture is too big.");
  return (await one<{ id: string }>(db, "insert into images (user_id, type, bytes) values ($1, $2, $3) returning id", [userId, type, bytes]))!.id;
}
