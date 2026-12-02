import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { normalizeContent, validateCampaign } from "@/lib/campaign-email";
import {
  buildPreview,
  CampaignError,
  countEligibleRecipients,
  deleteDraft,
  duplicateCampaign,
  fetchBrevoStats,
  getCampaign,
  getCounts,
  listCampaigns,
  listFailures,
  processBatch,
  saveDraft,
  sendTestEmail,
  startCampaign,
} from "@/lib/campaigns";
import { isEmailConfigured } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status });

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return fail("Sign in again.", 401);
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      const campaign = await getCampaign(id);
      if (!campaign) return fail("Campaign not found.", 404);
      const [counts, failures, stats] = await Promise.all([
        getCounts(id),
        listFailures(id),
        campaign.status === "draft" ? Promise.resolve(null) : fetchBrevoStats(campaign),
      ]);
      return NextResponse.json({ ok: true, campaign, counts, failures, stats });
    }
    const [campaigns, eligible] = await Promise.all([listCampaigns(), countEligibleRecipients()]);
    return NextResponse.json({ ok: true, campaigns, eligible, emailReady: isEmailConfigured() });
  } catch (error) {
    console.error("Claudvia campaigns load failed.", error);
    return fail("Could not load campaigns.", 503);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return fail("Sign in again.", 401);
  if (!sameOrigin(request)) return fail("Request blocked.", 403);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid request.", 400);
  }
  const action = typeof body.action === "string" ? body.action : "";
  const id = typeof body.id === "string" && body.id ? body.id : null;
  const content = () => normalizeContent((body.content ?? {}) as Record<string, unknown>);

  try {
    switch (action) {
      case "save": {
        const campaign = await saveDraft(id, content());
        return NextResponse.json({ ok: true, campaign, message: "Draft saved." });
      }
      case "preview": {
        const value = content();
        return NextResponse.json({ ok: true, ...buildPreview(value), problems: validateCampaign(value) });
      }
      case "test": {
        if (!isEmailConfigured()) return fail("Email is not set up on the server yet.", 503);
        const to = await sendTestEmail(content());
        return NextResponse.json({ ok: true, message: `Test email sent to ${to}.` });
      }
      case "duplicate": {
        if (!id) return fail("Choose a campaign.", 400);
        return NextResponse.json({ ok: true, campaign: await duplicateCampaign(id), message: "Copy created as a new draft." });
      }
      case "delete": {
        if (!id) return fail("Choose a campaign.", 400);
        const removed = await deleteDraft(id);
        return removed ? NextResponse.json({ ok: true, message: "Draft deleted." }) : fail("Only drafts can be deleted.", 409);
      }
      case "send": {
        if (!id) return fail("Choose a campaign.", 400);
        if (!isEmailConfigured()) return fail("Email is not set up on the server yet.", 503);
        if (body.confirm !== "SEND") return fail("Type SEND to confirm.", 400);
        const expected = typeof body.expectedCount === "number" ? body.expectedCount : NaN;
        // Save the exact content that was reviewed, then lock it. Nothing can change after this point.
        if (body.content) await saveDraft(id, content());
        await startCampaign(id, expected);
        const result = await processBatch(id);
        return NextResponse.json({ ok: true, ...result });
      }
      case "continue": {
        if (!id) return fail("Choose a campaign.", 400);
        if (!isEmailConfigured()) return fail("Email is not set up on the server yet.", 503);
        return NextResponse.json({ ok: true, ...(await processBatch(id)) });
      }
      default:
        return fail("Unknown action.", 400);
    }
  } catch (error) {
    if (error instanceof CampaignError) return fail(error.message, error.status);
    console.error("Claudvia campaign action failed.", error);
    return fail("Something went wrong. Nothing was sent twice; open the campaign to check its status.", 500);
  }
}
