import { escapeHtml as escape } from "./mail";

/** Brand colours as hex: mail clients don't understand oklch or variables. */
const color = {
  page: "#f1f1f6",
  card: "#ffffff",
  border: "#e4e4ec",
  text: "#18181b",
  muted: "#6b6b76",
  accent: "#5b5ce6",
  onAccent: "#ffffff",
};
const font =
  "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type MailContent = {
  /** Shown by inboxes next to the subject, never in the body. */
  preview: string;
  heading: string;
  /** Plain-text paragraphs; escaped here. */
  paragraphs: string[];
  /** Short lines shown as a list, for example what changed. */
  details?: string[];
  action?: { label: string; href: string };
  /** Small print under the card: why this mail came. Plain text. */
  footer: string;
  /** An optional link in the footer, after its text. */
  footerLink?: { label: string; href: string };
};

/**
 * A DataDeal email: the brand mark, one card with a heading, the text and a
 * button, the link written out for clients that block buttons, and the
 * footer. Tables and inline styles, so Outlook and Gmail render it alike.
 */
export function mailHtml(content: MailContent) {
  const paragraph = (text: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${color.text}">${escape(text)}</p>`;
  const details = content.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;padding:6px 0;border-collapse:separate;background:${color.page};border-radius:12px">${content.details
        .map(
          (line) =>
            `<tr><td style="padding:4px 16px;font-size:15px;line-height:22px;color:${color.text}">${escape(line)}</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const action = content.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:${color.accent}"><a href="${escape(content.action.href)}" style="display:inline-block;padding:13px 28px;font-family:${font};font-size:16px;font-weight:600;line-height:20px;color:${color.onAccent};text-decoration:none;border-radius:999px">${escape(content.action.label)}</a></td></tr></table>
<p style="margin:0;font-size:13px;line-height:20px;color:${color.muted}">Button not working? Paste this link into your browser:<br><a href="${escape(content.action.href)}" style="color:${color.accent};word-break:break-all">${escape(content.action.href)}</a></p>`
    : "";
  const footerLink = content.footerLink
    ? ` <a href="${escape(content.footerLink.href)}" style="color:${color.muted};text-decoration:underline">${escape(content.footerLink.label)}</a>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(content.heading)}</title>
</head>
<body style="margin:0;padding:0;background:${color.page};font-family:${font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(content.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.page}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 20px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="32" height="32" align="center" valign="middle" style="width:32px;height:32px;background:${color.accent};border-radius:9px;font-family:${font};font-size:18px;font-weight:700;line-height:32px;color:${color.onAccent}">D</td>
<td style="padding-left:10px;font-family:${font};font-size:18px;font-weight:600;color:${color.text}">DataDeal</td>
</tr></table>
</td></tr>
<tr><td style="background:${color.card};border:1px solid ${color.border};border-radius:16px;padding:32px 28px;font-family:${font}">
<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;font-weight:600;color:${color.text}">${escape(content.heading)}</h1>
${content.paragraphs.map(paragraph).join("\n")}
${details}
${action}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${font};font-size:12px;line-height:18px;color:${color.muted}">${escape(content.footer)}${footerLink}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** The same mail as plain text, for clients that show no HTML. */
export function mailText(content: MailContent) {
  return [
    content.heading,
    "",
    ...content.paragraphs.flatMap((text) => [text, ""]),
    ...(content.details?.length ? [...content.details, ""] : []),
    ...(content.action
      ? [`${content.action.label}: ${content.action.href}`, ""]
      : []),
    "—",
    content.footerLink
      ? `${content.footer} ${content.footerLink.label}: ${content.footerLink.href}`
      : content.footer,
  ].join("\n");
}
