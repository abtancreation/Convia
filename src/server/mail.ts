export type Mail = { to: string; subject: string; /** Plain sentences, in order. */ lines: string[]; button?: { label: string; url: string }; code?: string; /** Where one tap stops more emails like this. */ unsubscribe?: string };
/** Sends up to 100 different emails in one go. */
export type BulkMailer = (mails: Mail[], key: string) => Promise<void>;
export type Mailer = (mail: Mail, key?: string) => Promise<void>;

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function html({ lines, button, code, unsubscribe }: Mail): string {
  const p = (text: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#333">${safe(text)}</p>`;
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f7f7f7;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">
<div style="background:#5a2899;padding:24px;color:#fff;font-size:24px;font-weight:bold">Convia</div>
<div style="padding:32px 24px 16px">${lines.map(p).join("")}
${code ? `<p style="margin:0 0 24px;font-size:36px;font-weight:bold;letter-spacing:8px;color:#5a2899">${safe(code)}</p>` : ""}
${button ? `<p style="margin:0 0 24px"><a href="${safe(button.url)}" style="display:inline-block;background:#5a2899;color:#fff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px">${safe(button.label)}</a></p><p style="margin:0 0 16px;font-size:13px;color:#666;word-break:break-all">${safe(button.url)}</p>` : ""}
${unsubscribe ? `<p style="margin:24px 0 16px;padding-top:16px;border-top:1px solid #e9e9e9;font-size:13px;color:#666"><a href="${safe(unsubscribe)}" style="color:#666">Stop invites from this organizer</a></p>` : ""}
</div></div></body></html>`;
}

export const plain = ({ lines, button, code, unsubscribe }: Mail) => [...lines, code, button && `${button.label}: ${button.url}`, unsubscribe && `Stop invites from this organizer: ${unsubscribe}`].filter(Boolean).join("\n\n");

const letter = (from: string, mail: Mail) => ({
  from, to: mail.to, subject: mail.subject, html: html(mail), text: plain(mail),
  // Mail apps show their own unsubscribe button for these.
  ...(mail.unsubscribe && { headers: { "List-Unsubscribe": `<${mail.unsubscribe.replace("/unsubscribe?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
});

async function post(url: string, apiKey: string, body: unknown, key?: string) {
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.ok) return;
  const problem = (await response.json().catch(() => null)) as { name?: string } | null;
  // This key was used before, so these people already have their email.
  if (response.status === 409 && problem?.name === "invalid_idempotent_request") return;
  throw new Error(`Email wasn’t sent (${response.status} ${problem?.name ?? ""}).`);
}

/** Sends through Resend. `key` stops the same email going out twice when a job is tried again. */
export const resend = (apiKey: string, from: string, base = "https://api.resend.com"): Mailer => (mail, key) => post(`${base}/emails`, apiKey, letter(from, mail), key);
export const resendMany = (apiKey: string, from: string, base = "https://api.resend.com"): BulkMailer => (mails, key) => post(`${base}/emails/batch`, apiKey, mails.map((mail) => letter(from, mail)), key);
