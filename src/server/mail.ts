import type { EventCard } from "./cards";

type Link = { label: string; url: string };
export type Mail = {
  to: string;
  subject: string;
  /** The big line at the top. The subject, unless it reads better another way. */
  title?: string;
  /** Plain sentences, in order. */
  lines: string[];
  /** Picture, name, date and place of the event it is about. */
  event?: EventCard;
  /** Short facts, one per row. */
  facts?: [label: string, value: string][];
  button?: Link;
  /** Other things to do, under the button. */
  more?: Link[];
  code?: string;
  /** Small print under everything else. */
  note?: string;
  /** Where one tap stops more emails like this. */
  unsubscribe?: string;
  files?: { name: string; type: string; content: Buffer }[];
};
/** Sends up to 100 different emails in one go. These can't carry files. */
export type BulkMailer = (mails: Mail[], key: string) => Promise<void>;
export type Mailer = (mail: Mail, key?: string) => Promise<void>;

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const font = "font-family:Manrope,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const PURPLE = "#5a2899";

/**
 * The Convia look for every email. Mail apps understand little more than tables and styles on each
 * part, and many hide pictures at first, so everything also reads well without them.
 */
export function html({ subject, title = subject, lines, event, facts, button, more, code, note, unsubscribe }: Mail, site: string): string {
  const row = (inside: string, style = "") => `<tr><td class="side" style="padding:0 40px;${style}">${inside}</td></tr>`;
  const link = ({ label, url }: Link, style: string) => `<a href="${safe(url)}" style="${style}">${safe(label)}</a>`;
  const pill = `display:block;${font};font-size:16px;line-height:20px;font-weight:700;text-align:center;text-decoration:none;padding:16px 24px;border-radius:999px`;
  const card = event && row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:20px;overflow:hidden;background:#f9f7fb;border:1px solid #e1d3ec">
${event.image ? `<tr><td style="font-size:0;line-height:0"><img src="${safe(event.image)}" width="518" alt="" style="display:block;width:100%;height:auto;max-height:280px;object-fit:cover;border-radius:20px 20px 0 0"></td></tr>` : ""}
<tr><td style="padding:24px;${font}"><p style="margin:0 0 14px;font-size:22px;line-height:1.2;font-weight:800;color:#1a1024">${safe(event.title)}</p>
${[["When", event.when], ["Where", event.where]].map(([label, value]) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.45;color:#1a1024"><span style="color:#6d5c80">${label}</span><br><strong style="font-weight:600">${safe(value)}</strong></p>`).join("")}
</td></tr></table>`, "padding-bottom:24px");
  const table = facts?.length && row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e9e9e9">${facts.map(([label, value]) => `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #e9e9e9;${font};font-size:15px;line-height:1.4;color:#6b6b6b">${safe(label)}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #e9e9e9;${font};font-size:15px;line-height:1.4;font-weight:600;color:#1a1024">${safe(value)}</td></tr>`).join("")}</table>`, "padding-bottom:24px");
  const small = `${font};font-size:13px;line-height:1.5;color:#6b6b6b`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${safe(subject)}</title>
<style>@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap');@media(max-width:480px){.side{padding-left:24px!important;padding-right:24px!important}.title{font-size:26px!important}}</style></head>
<body style="margin:0;padding:0;background:#f1edf6">
<div style="display:none;max-height:0;overflow:hidden">${safe(lines[0] ?? subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1edf6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden">
<tr><td bgcolor="#0b0711" style="background:#0b0711;font-size:0;line-height:0;border-radius:24px 24px 0 0"><a href="${safe(site)}" style="text-decoration:none"><img src="${safe(site)}/email/header.jpg" width="600" alt="Convia" style="display:block;width:100%;height:auto;border-radius:24px 24px 0 0;color:#ffffff;${font};font-size:28px;line-height:72px;font-weight:800;text-align:center"></a></td></tr>
${row(`<h1 class="title" style="margin:0;${font};font-size:30px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:#1a1024">${safe(title)}</h1>`, "padding-top:28px;padding-bottom:16px")}
${row(lines.map((text) => `<p style="margin:0 0 14px;${font};font-size:16px;line-height:1.55;color:#3d3547">${safe(text)}</p>`).join(""), "padding-bottom:10px")}
${code ? row(`<p style="margin:0;padding:20px;border-radius:16px;background:#f9f7fb;border:1px solid #e1d3ec;text-align:center;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:36px;line-height:1.1;font-weight:700;letter-spacing:10px;color:${PURPLE}">${safe(code)}</p>`, "padding-bottom:24px") : ""}
${card || ""}
${table || ""}
${button ? row(link(button, `${pill};background:${PURPLE};color:#ffffff`), "padding-bottom:12px") : ""}
${more?.length ? row(more.map((item) => link(item, `${pill};margin-bottom:12px;background:#ffffff;color:${PURPLE};border:1px solid #c9b3de`)).join(""), "padding-bottom:4px") : ""}
${note ? row(`<p style="margin:0;${small}">${safe(note)}</p>`, "padding-top:8px;padding-bottom:12px") : ""}
${unsubscribe ? row(`<p style="margin:0;padding-top:16px;border-top:1px solid #e9e9e9;${small}"><a href="${safe(unsubscribe)}" style="color:#6b6b6b">Stop invites from this organizer</a></p>`, "padding-top:8px;padding-bottom:12px") : ""}
<tr><td style="padding:0 0 20px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td align="center" bgcolor="#0b0711" style="background:#0b0711;padding:28px 24px 20px;${font};font-size:14px;line-height:1.6;color:#cfc4dc"><strong style="color:#ffffff;font-size:16px">Bring people together.</strong><br>
${[["Browse events", "/events"], ["Find my ticket", "/find-ticket"], ["Contact", "/contact"], ["Terms", "/terms"], ["Privacy", "/privacy"]].map(([label, path]) => `<a href="${safe(site + path)}" style="color:#cfc4dc;text-decoration:underline;white-space:nowrap">${label}</a>`).join(" &nbsp; ")}</td></tr>
<tr><td bgcolor="#0b0711" style="background:#0b0711;font-size:0;line-height:0;border-radius:0 0 24px 24px"><img src="${safe(site)}/email/footer.jpg" width="600" alt="" style="display:block;width:100%;height:auto;border-radius:0 0 24px 24px"></td></tr>
</table></td></tr></table></body></html>`;
}

/** The same email for people who read without pictures or colours. */
export const plain = ({ lines, event, facts, button, more, code, note, unsubscribe }: Mail) =>
  [...lines, code, event && `${event.title}\nWhen: ${event.when}\nWhere: ${event.where}`, facts?.map(([label, value]) => `${label}: ${value}`).join("\n"), ...[button, ...(more ?? [])].map((item) => item && `${item.label}: ${item.url}`), note, unsubscribe && `Stop invites from this organizer: ${unsubscribe}`].filter(Boolean).join("\n\n");

const letter = (from: string, site: string, mail: Mail) => ({
  from, to: mail.to, subject: mail.subject, html: html(mail, site), text: plain(mail),
  // Mail apps show their own unsubscribe button for these.
  ...(mail.unsubscribe && { headers: { "List-Unsubscribe": `<${mail.unsubscribe.replace("/unsubscribe?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  ...(mail.files?.length && { attachments: mail.files.map(({ name, type, content }) => ({ filename: name, content_type: type, content: content.toString("base64") })) }),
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

type Sender = { apiKey: string; from: string; /** Where the pictures and links are. */ site: string; base?: string };
/** Sends through Resend. `key` stops the same email going out twice when a job is tried again. */
export const resend = ({ apiKey, from, site, base = "https://api.resend.com" }: Sender): Mailer => (mail, key) => post(`${base}/emails`, apiKey, letter(from, site, mail), key);
export const resendMany = ({ apiKey, from, site, base = "https://api.resend.com" }: Sender): BulkMailer => (mails, key) => post(`${base}/emails/batch`, apiKey, mails.map((mail) => letter(from, site, mail)), key);
