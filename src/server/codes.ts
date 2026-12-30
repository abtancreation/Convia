import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// No 0/O, 1/I/L or U, so an ID can be read out loud at a noisy door.
const letters = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

function random(length: number): string {
  let text = "";
  while (text.length < length) {
    for (const byte of randomBytes(length)) {
      // Skipping the last few values keeps every letter equally likely.
      if (byte < 240 && text.length < length) text += letters[byte % 30];
    }
  }
  return text;
}

/** "CNV-7K2M-Q9XD": printed on the ticket, and typed at the door if the QR won't scan. */
export const newTicketId = () => `CNV-${random(4)}-${random(4)}`;
/** Order, refund and payout references. Paystack wants at least 16 characters. */
export const newReference = (kind: "ORD" | "RFD" | "PAY") => `${kind}-${random(16)}`;
/** A one-time code an organizer reads out to connect a phone to a door. */
export const newPairCode = () => random(8);
export const newToken = () => randomBytes(32).toString("base64url");

export const sha256 = (text: string) => createHash("sha256").update(text).digest();

const seal = (id: string, secret: string) => createHmac("sha256", secret).update(`ticket:${id}`).digest("base64url").slice(0, 16);

/**
 * What the QR code holds: the ticket ID and a seal only our server can make. The seal is worked out
 * when needed and never stored, so a copy of the database can't be used to print tickets.
 */
export const qrText = (id: string, secret: string) => `${id}.${seal(id, secret)}`;

export function readQr(text: string, secret: string): { id: string; genuine: boolean } {
  const [id, given = ""] = text.trim().split(".", 2);
  const real = seal(id, secret);
  return { id, genuine: given.length === real.length && timingSafeEqual(Buffer.from(given), Buffer.from(real)) };
}

/** What a door phone keeps for each ticket: enough to recognise its QR, not enough to make one. */
export const qrPrint = (text: string) => sha256(text).subarray(0, 12).toString("base64url");
