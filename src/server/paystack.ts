import { createHmac, timingSafeEqual } from "node:crypto";
import { Problem } from "./problem";

export type Payment = { reference: string; status: string; /** Kobo. */ amount: number; currency: string; id: string };

/** The parts of Paystack we use. Tests swap in a pretend one. */
export type Paystack = {
  startPayment(input: { reference: string; email: string; amount: number; returnTo: string; metadata: Record<string, string> }): Promise<{ url: string }>;
  findPayment(reference: string): Promise<Payment | null>;
  refund(input: { payment: string; amount: number; reference: string }): Promise<{ id: string }>;
  transfer(input: { reference: string; amount: number; recipient: string; reason: string }): Promise<void>;
  banks(): Promise<{ code: string; name: string }[]>;
  /** The name on an account, or null when the bank has no such account. */
  accountName(input: { number: string; bank: string }): Promise<string | null>;
  /** Saves an account with Paystack. Only the code it returns is kept by us. */
  saveAccount(input: { name: string; number: string; bank: string }): Promise<string>;
  /** "ok", or in a few words why payments can't work. */
  check(): Promise<string>;
};

export function paystack(givenKey: string, base = "https://api.paystack.co"): Paystack {
  // A space or line break copied along with the key would make every request fail.
  const secretKey = givenKey.trim();
  async function call(path: string, body?: unknown) {
    const response = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const answer = (await response.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: Record<string, unknown> };
    return { ok: response.ok && answer.status === true, code: response.status, message: answer.message ?? `Paystack answered ${response.status}`, data: answer.data ?? {} };
  }
  return {
    async startPayment({ reference, email, amount, returnTo, metadata }) {
      const { ok, message, data } = await call("/transaction/initialize", { reference, email, amount, currency: "NGN", callback_url: returnTo, metadata });
      if (!ok) throw new Error(message);
      return { url: String(data.authorization_url) };
    },
    async findPayment(reference) {
      const { ok, code, message, data } = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
      if (!ok && (code === 404 || code === 400)) return null; // nobody has tried to pay yet
      if (!ok) throw new Error(message);
      return { reference: String(data.reference), status: String(data.status), amount: Number(data.amount), currency: String(data.currency), id: String(data.id) };
    },
    async refund({ payment, amount, reference }) {
      const { ok, message, data } = await call("/refund", { transaction: payment, amount, currency: "NGN", reference });
      if (!ok) throw new Error(message);
      return { id: String(data.id ?? "") };
    },
    async transfer({ reference, amount, recipient, reason }) {
      const { ok, message, data } = await call("/transfer", { source: "balance", currency: "NGN", reference, amount, recipient, reason });
      if (!ok) throw new Error(message);
      if (data.status === "otp") throw new Error("Paystack is asking for a one-time code. Turn that off for transfers in the dashboard.");
    },
    async check() {
      if (!/^sk_(test|live)_/.test(secretKey)) return "that is not a secret key";
      const { ok, code } = await call("/balance").catch(() => ({ ok: false, code: 0 }));
      return ok ? "ok" : code === 401 ? "key refused" : code ? `error ${code}` : "no answer";
    },
    async banks() {
      const { ok, message, data } = await call("/bank?currency=NGN&perPage=100");
      if (!ok) throw new Error(message);
      const seen = new Set<string>();
      return (data as unknown as { code: string; name: string; active?: boolean }[])
        .filter(({ code, active }) => active !== false && !seen.has(code) && seen.add(code))
        .map(({ code, name }) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async accountName({ number, bank }) {
      const { ok, code, message, data } = await call(`/bank/resolve?account_number=${encodeURIComponent(number)}&bank_code=${encodeURIComponent(bank)}`);
      if (!ok && /limit/i.test(message)) throw new Problem("Paystack can’t check more accounts right now. Please try again tomorrow.", 503);
      if (!ok && (code === 400 || code === 404 || code === 422)) return null;
      if (!ok) throw new Error(message);
      return String(data.account_name);
    },
    async saveAccount({ name, number, bank }) {
      const { ok, message, data } = await call("/transferrecipient", { type: "nuban", currency: "NGN", name, account_number: number, bank_code: bank });
      if (!ok) throw new Error(message);
      return String(data.recipient_code);
    },
  };
}

const cut = (text: string, at: string): [string, string] => {
  const i = text.indexOf(at);
  return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + 1)];
};
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hmac = (key: string, ...parts: (string | Buffer)[]) => parts.reduce((mac, part) => mac.update(part), createHmac("sha512", key)).digest("hex");

/** The signed-with-time header, sent once a signing secret exists on the Paystack dashboard. */
function hasNewSignature(raw: Buffer, header: string, secret: string, now: number): boolean {
  let time = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [name, value] = cut(part.trim(), "=");
    if (name === "t") time = value;
    // "v1=whk_...:<signature>", and two of them while a secret is being replaced.
    if (name === "v1") signatures.push(cut(value, ":")[1]);
  }
  if (!/^\d+$/.test(time) || Math.abs(now / 1000 - Number(time)) > 300) return false;
  const real = hmac(secret, `${time}.`, raw);
  return signatures.some((given) => same(given, real));
}

/**
 * Checks that a message really came from Paystack. Either signature proves it, because each needs a
 * key only Paystack and we have. A repeated message changes nothing: it is saved once, and payments
 * are always checked with Paystack before anything happens.
 */
export function isFromPaystack(raw: Buffer, headers: Headers, keys: { webhookSecret?: string; secretKey?: string }, now = Date.now()): boolean {
  const newer = headers.get("paystack-signature");
  if (newer && keys.webhookSecret && hasNewSignature(raw, newer, keys.webhookSecret, now)) return true;
  return Boolean(keys.secretKey) && same(headers.get("x-paystack-signature") ?? "", hmac(keys.secretKey!, raw));
}
