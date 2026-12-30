export type Mail = { to: string; subject: string; /** Plain sentences, in order. */ lines: string[]; button?: { label: string; url: string }; code?: string };
export type Mailer = (mail: Mail, key?: string) => Promise<void>;

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function html({ lines, button, code }: Mail): string {
  const p = (text: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#333">${safe(text)}</p>`;
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f7f7f7;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">
<div style="background:#5a2899;padding:24px;color:#fff;font-size:24px;font-weight:bold">Convia</div>
<div style="padding:32px 24px 16px">${lines.map(p).join("")}
${code ? `<p style="margin:0 0 24px;font-size:36px;font-weight:bold;letter-spacing:8px;color:#5a2899">${safe(code)}</p>` : ""}
${button ? `<p style="margin:0 0 24px"><a href="${safe(button.url)}" style="display:inline-block;background:#5a2899;color:#fff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px">${safe(button.label)}</a></p><p style="margin:0 0 16px;font-size:13px;color:#666;word-break:break-all">${safe(button.url)}</p>` : ""}
</div></div></body></html>`;
}

export const plain = ({ lines, button, code }: Mail) => [...lines, code, button && `${button.label}: ${button.url}`].filter(Boolean).join("\n\n");

/** Sends through Resend. `key` stops the same email going out twice when a job is tried again. */
export function resend(apiKey: string, from: string, base = "https://api.resend.com"): Mailer {
  return async (mail, key) => {
    const response = await fetch(`${base}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
      body: JSON.stringify({ from, to: mail.to, subject: mail.subject, html: html(mail), text: plain(mail) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Email wasn’t sent (${response.status}).`);
  };
}
