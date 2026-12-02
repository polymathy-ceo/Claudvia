/**
 * Builds the HTML and plain-text versions of a marketing email campaign.
 * Pure functions with no server-only imports, so the same code is used for the preview, the test email
 * and the real send. Everything the admin types is HTML-escaped; only a small, safe set of formatting is supported.
 */

export type SocialLink = { label: string; url: string };

export type CampaignContent = {
  subject: string;
  previewText: string;
  /** Written with a few simple marks: "# Heading", "## Subheading", "**bold**", "[text](https://link)", "- list item", "---". */
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  socialLinks: SocialLink[];
  /** Optional extra line above the footer links. */
  footerNote: string;
  /** Optional line such as a business address. */
  addressLine: string;
};

export const LIMITS = {
  subject: 150,
  previewText: 180,
  body: 20000,
  ctaLabel: 40,
  url: 1000,
  socialLabel: 30,
  socialMax: 6,
  footerNote: 400,
  addressLine: 200,
} as const;

export const BRAND = { ink: "#0c1026", accent: "#2638ff", paper: "#f3f5f8", body: "#2b3042", muted: "#6a6f83", line: "#e3e6ee" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

export function isHttpsUrl(value: string): boolean {
  if (!value || value.length > LIMITS.url || /[\s<>"']/.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function isSafeLinkTarget(value: string): boolean {
  if (/^mailto:[^\s<>"']+@[^\s<>"']+$/i.test(value)) return true;
  if (!/^https?:\/\//i.test(value) || /[\s<>"']/.test(value) || value.length > LIMITS.url) return false;
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

/** Cleans what the admin entered into a consistent shape. Does not judge it; see validateCampaign. */
export function normalizeContent(input: Partial<Record<keyof CampaignContent, unknown>>): CampaignContent {
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
  const links: SocialLink[] = Array.isArray(input.socialLinks)
    ? input.socialLinks
        .map((item) => {
          const record = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
          return { label: text(record.label, LIMITS.socialLabel), url: text(record.url, LIMITS.url) };
        })
        .filter((item) => item.label || item.url)
        .slice(0, LIMITS.socialMax)
    : [];
  return {
    subject: text(input.subject, LIMITS.subject).replace(/\n/g, " "),
    previewText: text(input.previewText, LIMITS.previewText).replace(/\n/g, " "),
    body: text(input.body, LIMITS.body),
    ctaLabel: text(input.ctaLabel, LIMITS.ctaLabel).replace(/\n/g, " "),
    ctaUrl: text(input.ctaUrl, LIMITS.url),
    socialLinks: links,
    footerNote: text(input.footerNote, LIMITS.footerNote),
    addressLine: text(input.addressLine, LIMITS.addressLine).replace(/\n/g, " "),
  };
}

/** Problems that must be fixed before a test or a real send. A draft can be saved with any of them. */
export function validateCampaign(content: CampaignContent): string[] {
  const problems: string[] = [];
  if (!content.subject) problems.push("Add an email subject.");
  if (!content.body) problems.push("Write the main message.");
  if (content.ctaLabel && !content.ctaUrl) problems.push("Add the button link, or clear the button text.");
  if (content.ctaUrl && !content.ctaLabel) problems.push("Add the button text, or clear the button link.");
  if (content.ctaUrl && !isHttpsUrl(content.ctaUrl)) problems.push("The button link must be a full https:// address.");
  content.socialLinks.forEach((link, index) => {
    if (!link.label || !link.url) problems.push(`Social link ${index + 1} needs both a name and an address.`);
    else if (!isHttpsUrl(link.url)) problems.push(`Social link ${index + 1} must be a full https:// address.`);
  });
  return problems;
}

/* ---------- Body formatting ---------- */

function inline(raw: string): string {
  // Escape first, then turn the small set of marks into tags. Escaped text cannot contain HTML.
  let html = escapeHtml(raw);
  html = html.replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,1000})\)/g, (_match, label: string, target: string) => {
    const decoded = target.replace(/&amp;/g, "&");
    if (!isSafeLinkTarget(decoded)) return label;
    return `<a href="${escapeHtml(decoded)}" style="color:${BRAND.accent};text-decoration:underline;" target="_blank" rel="noopener">${label}</a>`;
  });
  html = html.replace(/\*\*([^*\n]{1,300})\*\*/g, "<strong>$1</strong>");
  return html;
}

function plainInline(raw: string): string {
  return raw
    .replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,1000})\)/g, (_m, label: string, target: string) => (isSafeLinkTarget(target) ? `${label} (${target})` : label))
    .replace(/\*\*([^*\n]{1,300})\*\*/g, "$1");
}

type Block =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "hr" };

export function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;
  const flushParagraph = () => { if (paragraph.length) { blocks.push({ type: "p", text: paragraph.join("\n") }); paragraph = []; } };
  const flushList = () => { if (list && list.length) blocks.push({ type: "ul", items: list }); list = null; };
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) { flushParagraph(); flushList(); continue; }
    if (/^---+$/.test(trimmed)) { flushParagraph(); flushList(); blocks.push({ type: "hr" }); continue; }
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) { flushParagraph(); flushList(); blocks.push({ type: heading[1].length === 1 ? "h2" : "h3", text: heading[2] }); continue; }
    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (bullet) { flushParagraph(); (list ??= []).push(bullet[1]); continue; }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return blocks;
}

function bodyToHtml(body: string): string {
  const font = "font-family:Arial,Helvetica,sans-serif;";
  return parseBody(body).map((block) => {
    switch (block.type) {
      case "h2": return `<h2 style="${font}margin:32px 0 12px;font-size:26px;line-height:1.25;color:${BRAND.ink};font-weight:700;">${inline(block.text)}</h2>`;
      case "h3": return `<h3 style="${font}margin:26px 0 10px;font-size:19px;line-height:1.3;color:${BRAND.ink};font-weight:700;">${inline(block.text)}</h3>`;
      case "p": return `<p style="${font}margin:0 0 18px;font-size:16px;line-height:1.7;color:${BRAND.body};">${inline(block.text).replace(/\n/g, "<br>")}</p>`;
      case "ul": return `<ul style="${font}margin:0 0 18px;padding:0 0 0 22px;font-size:16px;line-height:1.7;color:${BRAND.body};">${block.items.map((item) => `<li style="margin:0 0 6px;">${inline(item)}</li>`).join("")}</ul>`;
      case "hr": return `<hr style="border:0;border-top:1px solid ${BRAND.line};margin:28px 0;">`;
    }
  }).join("\n");
}

/* ---------- Full email ---------- */

export type RenderOptions = {
  /** Personal unsubscribe link for the recipient. */
  unsubscribeUrl: string;
  siteUrl: string;
  /** Adds a visible "test" banner. Used only for test sends. */
  isTest?: boolean;
};

export function renderCampaignHtml(content: CampaignContent, options: RenderOptions): string {
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const siteHost = (() => { try { return new URL(options.siteUrl).host; } catch { return "claudvia.vercel.app"; } })();
  const preheader = content.previewText
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeHtml(content.previewText)}${"&nbsp;&zwnj;".repeat(60)}</div>`
    : "";
  const testBanner = options.isTest
    ? `<tr><td style="background:#fff4d6;padding:10px 24px;${font}font-size:13px;color:#6b5200;text-align:center;">This is a test email. The unsubscribe link only works for real subscribers.</td></tr>`
    : "";
  const cta = content.ctaLabel && content.ctaUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 8px;"><tr><td align="center" bgcolor="${BRAND.accent}" style="border-radius:8px;"><a href="${escapeHtml(content.ctaUrl)}" target="_blank" rel="noopener" style="${font}display:inline-block;padding:15px 30px;font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(content.ctaLabel)}</a></td></tr></table>`
    : "";
  const social = content.socialLinks.length
    ? `<p style="${font}margin:0 0 14px;font-size:14px;line-height:1.9;color:${BRAND.muted};">${content.socialLinks.map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener" style="color:${BRAND.ink};font-weight:700;text-decoration:none;">${escapeHtml(link.label)}</a>`).join('<span style="color:#b6bacb;">&nbsp;&nbsp;|&nbsp;&nbsp;</span>')}</p>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.paper};">
${preheader}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${BRAND.paper};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
${testBanner}
<tr><td style="background:${BRAND.ink};padding:26px 32px;"><a href="${escapeHtml(options.siteUrl)}" target="_blank" rel="noopener" style="${font}font-size:15px;font-weight:700;letter-spacing:4px;color:#ffffff;text-decoration:none;">CLAUDVIA</a></td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${BRAND.accent};">&nbsp;</td></tr>
<tr><td style="padding:12px 32px 28px;">
${bodyToHtml(content.body)}
${cta}
</td></tr>
<tr><td style="padding:0 32px;"><hr style="border:0;border-top:1px solid ${BRAND.line};margin:0;"></td></tr>
<tr><td style="padding:24px 32px 32px;">
${social}
${content.footerNote ? `<p style="${font}margin:0 0 12px;font-size:13px;line-height:1.7;color:${BRAND.muted};">${escapeHtml(content.footerNote).replace(/\n/g, "<br>")}</p>` : ""}
<p style="${font}margin:0 0 12px;font-size:13px;line-height:1.7;color:${BRAND.muted};">You are receiving this email because you confirmed your subscription to Claudvia updates at ${escapeHtml(siteHost)}.</p>
<p style="${font}margin:0 0 12px;font-size:13px;line-height:1.7;color:${BRAND.muted};"><a href="${escapeHtml(options.unsubscribeUrl)}" style="color:${BRAND.ink};text-decoration:underline;">Unsubscribe</a> &nbsp;|&nbsp; <a href="${escapeHtml(options.siteUrl.replace(/\/+$/, ""))}/privacy" style="color:${BRAND.ink};text-decoration:underline;">Privacy Policy</a></p>
<p style="${font}margin:0;font-size:12px;line-height:1.7;color:#8b90a3;">&copy; ${new Date().getFullYear()} Claudvia.${content.addressLine ? ` ${escapeHtml(content.addressLine)}` : ""}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function renderCampaignText(content: CampaignContent, options: RenderOptions): string {
  const lines: string[] = [];
  if (options.isTest) lines.push("[TEST EMAIL: the unsubscribe link only works for real subscribers]", "");
  lines.push("CLAUDVIA", "");
  for (const block of parseBody(content.body)) {
    if (block.type === "h2") lines.push(plainInline(block.text).toUpperCase(), "");
    else if (block.type === "h3") lines.push(plainInline(block.text), "");
    else if (block.type === "p") lines.push(plainInline(block.text), "");
    else if (block.type === "ul") lines.push(...block.items.map((item) => `- ${plainInline(item)}`), "");
    else lines.push("----------", "");
  }
  if (content.ctaLabel && content.ctaUrl) lines.push(`${content.ctaLabel}: ${content.ctaUrl}`, "");
  if (content.socialLinks.length) lines.push(content.socialLinks.map((link) => `${link.label}: ${link.url}`).join("\n"), "");
  if (content.footerNote) lines.push(content.footerNote, "");
  lines.push("--", "You are receiving this email because you confirmed your subscription to Claudvia updates.", `Unsubscribe: ${options.unsubscribeUrl}`, `Privacy Policy: ${options.siteUrl.replace(/\/+$/, "")}/privacy`);
  if (content.addressLine) lines.push(content.addressLine);
  return lines.join("\n");
}
