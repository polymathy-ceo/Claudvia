import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { sendEmail } from "@/lib/email";
import { createUnsubscribeToken, getBaseUrl } from "@/lib/security";
import {
  normalizeContent,
  renderCampaignHtml,
  renderCampaignText,
  validateCampaign,
  type CampaignContent,
} from "@/lib/campaign-email";

/**
 * Private email campaigns. Completely separate from the public company updates system:
 * nothing here creates or touches a website post. Recipients are only active, confirmed newsletter subscribers.
 */

type SqlClient = { query: (query: string, params?: unknown[]) => Promise<Record<string, unknown>[]> };

export type CampaignStatus = "draft" | "sending" | "sent";

export type Campaign = CampaignContent & {
  id: string;
  status: CampaignStatus;
  createdAt: number;
  updatedAt: number;
  sendStartedAt: number | null;
  completedAt: number | null;
  recipientsTotal: number;
};

export type CampaignCounts = { total: number; queued: number; sending: number; sent: number; failed: number; skipped: number };

export const BATCH_SIZE = 20;
const CONCURRENCY = 4;
/** A claimed recipient that has not finished after this long is treated as interrupted and never retried automatically. */
const STALE_CLAIM_MS = 10 * 60 * 1000;

let databasePromise: Promise<SqlClient> | null = null;

async function database(): Promise<SqlClient> {
  if (!databasePromise) {
    const url = process.env.CLAUDVIA_DATABASE_URL;
    if (!url) throw new Error("CLAUDVIA_DATABASE_URL is not configured.");
    databasePromise = (async () => {
      const sql = neon(url) as unknown as SqlClient;
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_campaigns (
          id TEXT PRIMARY KEY,
          subject TEXT NOT NULL DEFAULT '',
          preview_text TEXT NOT NULL DEFAULT '',
          body TEXT NOT NULL DEFAULT '',
          cta_label TEXT NOT NULL DEFAULT '',
          cta_url TEXT NOT NULL DEFAULT '',
          social_links TEXT NOT NULL DEFAULT '[]',
          footer_note TEXT NOT NULL DEFAULT '',
          address_line TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent')),
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL,
          send_started_at BIGINT,
          completed_at BIGINT,
          recipients_total INTEGER NOT NULL DEFAULT 0
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS claudvia_campaign_recipients (
          campaign_id TEXT NOT NULL,
          subscriber_id TEXT NOT NULL,
          email TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'skipped')),
          error_message TEXT,
          provider_message_id TEXT,
          claimed_at BIGINT,
          sent_at BIGINT,
          PRIMARY KEY (campaign_id, subscriber_id)
        )
      `);
      await sql.query("CREATE INDEX IF NOT EXISTS claudvia_campaign_recipients_queue_idx ON claudvia_campaign_recipients(campaign_id, status)");
      return sql;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseSocial(value: unknown) {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapCampaign(row: Record<string, unknown>): Campaign {
  const content = normalizeContent({
    subject: row.subject,
    previewText: row.preview_text,
    body: row.body,
    ctaLabel: row.cta_label,
    ctaUrl: row.cta_url,
    socialLinks: parseSocial(row.social_links),
    footerNote: row.footer_note,
    addressLine: row.address_line,
  });
  return {
    ...content,
    id: String(row.id),
    status: String(row.status) as CampaignStatus,
    createdAt: num(row.created_at) ?? 0,
    updatedAt: num(row.updated_at) ?? 0,
    sendStartedAt: num(row.send_started_at),
    completedAt: num(row.completed_at),
    recipientsTotal: num(row.recipients_total) ?? 0,
  };
}

/* ---------- Drafts ---------- */

export async function listCampaigns(): Promise<Campaign[]> {
  const sql = await database();
  const rows = await sql.query("SELECT * FROM claudvia_campaigns ORDER BY updated_at DESC LIMIT 100");
  return rows.map(mapCampaign);
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const sql = await database();
  const rows = await sql.query("SELECT * FROM claudvia_campaigns WHERE id = $1 LIMIT 1", [id]);
  return rows[0] ? mapCampaign(rows[0]) : null;
}

/** Creates a draft, or updates an existing draft. A campaign that has started sending can no longer be edited. */
export async function saveDraft(id: string | null, input: Partial<Record<keyof CampaignContent, unknown>>): Promise<Campaign> {
  const sql = await database();
  const content = normalizeContent(input);
  const now = Date.now();
  const social = JSON.stringify(content.socialLinks);
  if (id) {
    const rows = await sql.query(
      `UPDATE claudvia_campaigns SET subject=$2, preview_text=$3, body=$4, cta_label=$5, cta_url=$6, social_links=$7,
         footer_note=$8, address_line=$9, updated_at=$10
       WHERE id=$1 AND status='draft' RETURNING *`,
      [id, content.subject, content.previewText, content.body, content.ctaLabel, content.ctaUrl, social, content.footerNote, content.addressLine, now]
    );
    if (!rows[0]) throw new CampaignError("This campaign has already been sent, or no longer exists, so it cannot be edited.", 409);
    return mapCampaign(rows[0]);
  }
  const rows = await sql.query(
    `INSERT INTO claudvia_campaigns (id, subject, preview_text, body, cta_label, cta_url, social_links, footer_note, address_line, status, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft',$10,$10) RETURNING *`,
    [randomUUID(), content.subject, content.previewText, content.body, content.ctaLabel, content.ctaUrl, social, content.footerNote, content.addressLine, now]
  );
  return mapCampaign(rows[0]);
}

export async function deleteDraft(id: string): Promise<boolean> {
  const sql = await database();
  const rows = await sql.query("DELETE FROM claudvia_campaigns WHERE id=$1 AND status='draft' RETURNING id", [id]);
  return rows.length > 0;
}

export async function duplicateCampaign(id: string): Promise<Campaign> {
  const source = await getCampaign(id);
  if (!source) throw new CampaignError("Campaign not found.", 404);
  return saveDraft(null, { ...source, subject: source.subject ? `${source.subject} (copy)`.slice(0, 150) : "" });
}

export class CampaignError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/* ---------- Recipients ---------- */

/** Only confirmed, active newsletter subscribers. Pending and unsubscribed addresses are never included, and account holders are a different table. */
export async function countEligibleRecipients(): Promise<number> {
  const sql = await database();
  const rows = await sql.query("SELECT COUNT(*)::int AS total FROM claudvia_subscribers WHERE status = 'active'");
  return num(rows[0]?.total) ?? 0;
}

export async function getCounts(id: string): Promise<CampaignCounts> {
  const sql = await database();
  const rows = await sql.query(
    "SELECT status, COUNT(*)::int AS total FROM claudvia_campaign_recipients WHERE campaign_id = $1 GROUP BY status",
    [id]
  );
  const counts: CampaignCounts = { total: 0, queued: 0, sending: 0, sent: 0, failed: 0, skipped: 0 };
  for (const row of rows) {
    const key = String(row.status) as keyof CampaignCounts;
    const value = num(row.total) ?? 0;
    if (key in counts && key !== "total") counts[key] = value;
    counts.total += value;
  }
  return counts;
}

/* ---------- Email assembly ---------- */

function unsubscribeLinks(email: string) {
  const base = getBaseUrl();
  const token = createUnsubscribeToken(email);
  return {
    page: `${base}/unsubscribe?token=${token}`,
    oneClick: `${base}/api/subscribe/unsubscribe?token=${token}`,
    base,
  };
}

export function campaignTag(id: string): string {
  return `claudvia-campaign-${id.slice(0, 8)}`;
}

function assertSendable(content: CampaignContent) {
  const problems = validateCampaign(content);
  if (problems.length) throw new CampaignError(problems[0]);
}

export function buildPreview(content: CampaignContent) {
  const base = (() => { try { return getBaseUrl(); } catch { return "https://claudvia.vercel.app"; } })();
  const options = { unsubscribeUrl: `${base}/unsubscribe`, siteUrl: base, isTest: false };
  return { html: renderCampaignHtml(content, options), text: renderCampaignText(content, options) };
}

/** Sends one test email, only to the admin address from the environment. Never to subscribers. */
export async function sendTestEmail(content: CampaignContent): Promise<string> {
  assertSendable(content);
  const to = process.env.CLAUDVIA_ADMIN_EMAIL?.trim().toLowerCase();
  if (!to) throw new CampaignError("CLAUDVIA_ADMIN_EMAIL is not configured, so there is nowhere to send the test.", 503);
  const links = unsubscribeLinks(to);
  const options = { unsubscribeUrl: links.page, siteUrl: links.base, isTest: true };
  await sendEmail({
    to,
    subject: `[Test] ${content.subject}`,
    html: renderCampaignHtml(content, options),
    text: renderCampaignText(content, options),
    tags: ["claudvia-campaign-test"],
  });
  return to;
}

/* ---------- Sending ---------- */

/**
 * Locks a draft and snapshots the recipients. The draft -> sending change is a single atomic UPDATE, so two clicks,
 * two tabs or a retried request can never start the same campaign twice. expectedCount must match the live
 * number of eligible subscribers, which proves the admin reviewed the number they are confirming.
 */
export async function startCampaign(id: string, expectedCount: number): Promise<{ campaign: Campaign; counts: CampaignCounts }> {
  const sql = await database();
  const campaign = await getCampaign(id);
  if (!campaign) throw new CampaignError("Campaign not found.", 404);
  if (campaign.status !== "draft") throw new CampaignError("This campaign has already been sent or is being sent.", 409);
  assertSendable(campaign);

  const eligible = await countEligibleRecipients();
  if (eligible === 0) throw new CampaignError("There are no confirmed subscribers to send to.", 409);
  if (!Number.isInteger(expectedCount) || expectedCount !== eligible) {
    throw new CampaignError(`The number of subscribers changed to ${eligible}. Review the new count and confirm again.`, 409);
  }

  const now = Date.now();
  const locked = await sql.query(
    "UPDATE claudvia_campaigns SET status='sending', send_started_at=$2, updated_at=$2 WHERE id=$1 AND status='draft' RETURNING id",
    [id, now]
  );
  if (!locked.length) throw new CampaignError("This campaign has already been sent or is being sent.", 409);

  await sql.query(
    `INSERT INTO claudvia_campaign_recipients (campaign_id, subscriber_id, email, status)
     SELECT $1::text, id, email, 'queued' FROM claudvia_subscribers WHERE status = 'active'
     ON CONFLICT (campaign_id, subscriber_id) DO NOTHING`,
    [id]
  );
  const counts = await getCounts(id);
  await sql.query("UPDATE claudvia_campaigns SET recipients_total=$2 WHERE id=$1", [id, counts.total]);
  return { campaign: (await getCampaign(id)) as Campaign, counts };
}

/**
 * Sends the next batch. Safe to call repeatedly and from several places at once: each recipient row is claimed
 * with FOR UPDATE SKIP LOCKED, so no address is ever emailed twice. When nothing is left, the campaign is marked sent.
 */
export async function processBatch(id: string, limit = BATCH_SIZE): Promise<{ campaign: Campaign; counts: CampaignCounts; done: boolean }> {
  const sql = await database();
  const campaign = await getCampaign(id);
  if (!campaign) throw new CampaignError("Campaign not found.", 404);
  if (campaign.status === "draft") throw new CampaignError("This campaign has not been started.", 409);
  if (campaign.status === "sent") return { campaign, counts: await getCounts(id), done: true };

  // Anything claimed long ago and never finished is marked failed, not retried, because it may already have been delivered.
  await sql.query(
    `UPDATE claudvia_campaign_recipients SET status='failed', error_message='Interrupted before confirmation. Not retried, to avoid a duplicate email.'
     WHERE campaign_id=$1 AND status='sending' AND claimed_at < $2`,
    [id, Date.now() - STALE_CLAIM_MS]
  );

  const claimed = await sql.query(
    `UPDATE claudvia_campaign_recipients r SET status='sending', claimed_at=$3
     WHERE r.campaign_id=$1 AND r.subscriber_id IN (
       SELECT subscriber_id FROM claudvia_campaign_recipients
       WHERE campaign_id=$1 AND status='queued'
       ORDER BY subscriber_id LIMIT $2 FOR UPDATE SKIP LOCKED
     ) RETURNING r.subscriber_id, r.email`,
    [id, limit, Date.now()]
  );

  const tag = campaignTag(id);
  const current: Campaign = campaign;
  let cursor = 0;
  async function worker() {
    while (cursor < claimed.length) {
      const row = claimed[cursor++];
      const subscriberId = String(row.subscriber_id);
      const email = String(row.email);
      try {
        // Re-check at the moment of sending: someone who unsubscribed after the snapshot must not get the email.
        const still = await sql.query("SELECT 1 AS ok FROM claudvia_subscribers WHERE id=$1 AND status='active'", [subscriberId]);
        if (!still.length) {
          await sql.query("UPDATE claudvia_campaign_recipients SET status='skipped', error_message='Unsubscribed before this email was sent.' WHERE campaign_id=$1 AND subscriber_id=$2", [id, subscriberId]);
          continue;
        }
        const links = unsubscribeLinks(email);
        const options = { unsubscribeUrl: links.page, siteUrl: links.base };
        const result = await sendEmail({
          to: email,
          subject: current.subject,
          html: renderCampaignHtml(current, options),
          text: renderCampaignText(current, options),
          headers: {
            "List-Unsubscribe": `<${links.oneClick}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
          tags: [tag],
        });
        await sql.query(
          "UPDATE claudvia_campaign_recipients SET status='sent', sent_at=$3, provider_message_id=$4, error_message=NULL WHERE campaign_id=$1 AND subscriber_id=$2",
          [id, subscriberId, Date.now(), result.messageId]
        );
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : "Email delivery failed.";
        await sql.query(
          "UPDATE claudvia_campaign_recipients SET status='failed', error_message=$3 WHERE campaign_id=$1 AND subscriber_id=$2",
          [id, subscriberId, message]
        ).catch(() => undefined);
        console.error("Claudvia campaign email failed.", { campaignId: id, subscriberId });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, claimed.length) }, () => worker()));

  let counts = await getCounts(id);
  let done = false;
  if (counts.queued === 0 && counts.sending === 0) {
    await sql.query(
      "UPDATE claudvia_campaigns SET status='sent', completed_at=$2, updated_at=$2 WHERE id=$1 AND status='sending'",
      [id, Date.now()]
    );
    done = true;
    counts = await getCounts(id);
  }
  return { campaign: (await getCampaign(id)) as Campaign, counts, done };
}

export async function listFailures(id: string) {
  const sql = await database();
  const rows = await sql.query(
    "SELECT email, error_message FROM claudvia_campaign_recipients WHERE campaign_id=$1 AND status='failed' ORDER BY email LIMIT 50",
    [id]
  );
  return rows.map((row) => ({ email: String(row.email), error: String(row.error_message ?? "") }));
}

/* ---------- Delivery statistics from Brevo (best effort) ---------- */

export type BrevoStats = { delivered: number; opens: number; uniqueOpens: number; clicks: number; uniqueClicks: number; bounces: number; blocked: number; unsubscribed: number };

export async function fetchBrevoStats(campaign: Campaign): Promise<BrevoStats | null> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || !campaign.sendStartedAt) return null;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const url = new URL("https://api.brevo.com/v3/smtp/statistics/aggregatedReport");
  url.searchParams.set("tag", campaignTag(campaign.id));
  url.searchParams.set("startDate", day(campaign.sendStartedAt));
  url.searchParams.set("endDate", day(Math.min(Date.now(), (campaign.completedAt ?? Date.now()) + 24 * 3600 * 1000)));
  try {
    const response = await fetch(url, { headers: { accept: "application/json", "api-key": apiKey }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const data = (await response.json()) as Record<string, unknown>;
    const n = (key: string) => num(data[key]) ?? 0;
    return {
      delivered: n("delivered"), opens: n("opens"), uniqueOpens: n("uniqueOpens"), clicks: n("clicks"), uniqueClicks: n("uniqueClicks"),
      bounces: n("hardBounces") + n("softBounces"), blocked: n("blocked"), unsubscribed: n("unsubscribed"),
    };
  } catch {
    return null;
  }
}
