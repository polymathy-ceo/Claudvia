"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Campaign, CampaignCounts, BrevoStats } from "@/lib/campaigns";

type Social = { label: string; url: string };
type Form = {
  id: string | null;
  subject: string;
  previewText: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  socialLinks: Social[];
  footerNote: string;
  addressLine: string;
};
type Notice = { kind: "success" | "error" | "info"; text: string } | null;
type Detail = { campaign: Campaign; counts: CampaignCounts; failures: { email: string; error: string }[]; stats: BrevoStats | null };

const EMPTY: Form = { id: null, subject: "", previewText: "", body: "", ctaLabel: "", ctaUrl: "", socialLinks: [], footerNote: "", addressLine: "" };

const STARTER_BODY = `# Big news from Claudvia

Write your announcement here. Leave a blank line between paragraphs.

You can use **bold**, [links](https://example.com) and lists:

- First point
- Second point`;

function contentOf(form: Form) {
  const { id: _id, ...content } = form;
  return content;
}

function fromCampaign(campaign: Campaign): Form {
  return {
    id: campaign.id,
    subject: campaign.subject,
    previewText: campaign.previewText,
    body: campaign.body,
    ctaLabel: campaign.ctaLabel,
    ctaUrl: campaign.ctaUrl,
    socialLinks: campaign.socialLinks,
    footerNote: campaign.footerNote,
    addressLine: campaign.addressLine,
  };
}

async function api<T = Record<string, unknown>>(method: "GET" | "POST", payload?: unknown, query = ""): Promise<T & { ok: boolean; message?: string }> {
  const response = await fetch(`/api/admin/campaigns${query}`, {
    method,
    headers: payload ? { "content-type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    cache: "no-store",
  });
  if (response.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Signed out");
  }
  const data = (await response.json().catch(() => ({ ok: false, message: "Unexpected response." }))) as T & { ok: boolean; message?: string };
  return data;
}

function when(ms: number | null) {
  if (!ms) return "";
  return new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** A button that shows its own progress and result, so every action gives clear feedback. */
function ActionButton({ busy, children, className = "button button--light", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button className={className} aria-busy={busy ? "true" : undefined} disabled={busy || rest.disabled} {...rest}>
      {children}
    </button>
  );
}

export default function CampaignStudio() {
  const [view, setView] = useState<"list" | "edit" | "detail">("list");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [eligible, setEligible] = useState<number | null>(null);
  const [emailReady, setEmailReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form>(EMPTY);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<"" | "save" | "test" | "preview" | "review" | "send" | "delete" | "copy">("");
  const [problems, setProblems] = useState<string[]>([]);
  const [preview, setPreview] = useState<{ html: string; text: string } | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [reviewing, setReviewing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [typed, setTyped] = useState("");
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [dirty, setDirty] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const flash = useCallback((kind: "success" | "error" | "info", text: string) => setNotice({ kind, text }), []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ campaigns: Campaign[]; eligible: number; emailReady: boolean }>("GET");
      if (data.ok) {
        setCampaigns(data.campaigns);
        setEligible(data.eligible);
        setEmailReady(data.emailReady);
      } else flash("error", data.message || "Could not load campaigns.");
    } catch {
      flash("error", "Could not load campaigns. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => { void loadList(); }, [loadList]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Live preview, refreshed shortly after the person stops typing.
  useEffect(() => {
    if (view !== "edit") return;
    const timer = window.setTimeout(async () => {
      try {
        const data = await api<{ html: string; text: string; problems: string[] }>("POST", { action: "preview", content: contentOf(form) });
        if (data.ok) { setPreview({ html: data.html, text: data.text }); setProblems(data.problems); }
      } catch { /* keep the last preview */ }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [form, view]);

  const update = <K extends keyof Form>(key: K, value: Form[K]) => { setForm((current) => ({ ...current, [key]: value })); setDirty(true); };

  function startNew() {
    setForm({ ...EMPTY, body: STARTER_BODY });
    setPreview(null); setProblems([]); setNotice(null); setReviewing(false); setDirty(false);
    setView("edit");
  }

  async function openCampaign(campaign: Campaign) {
    setNotice(null); setReviewing(false);
    if (campaign.status === "draft") {
      setForm(fromCampaign(campaign)); setPreview(null); setDirty(false); setView("edit");
      return;
    }
    setView("detail"); setDetail(null);
    const data = await api<Detail>("GET", undefined, `?id=${encodeURIComponent(campaign.id)}`);
    if (data.ok) setDetail(data); else flash("error", data.message || "Could not load this campaign.");
  }

  async function save(): Promise<string | null> {
    setBusy("save");
    try {
      const data = await api<{ campaign: Campaign }>("POST", { action: "save", id: form.id, content: contentOf(form) });
      if (!data.ok) { flash("error", data.message || "Could not save the draft."); return null; }
      setForm((current) => ({ ...current, id: data.campaign.id }));
      setDirty(false);
      flash("success", "Draft saved.");
      return data.campaign.id;
    } catch {
      flash("error", "Could not save the draft. Check your connection and try again.");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      const data = await api("POST", { action: "test", content: contentOf(form) });
      flash(data.ok ? "success" : "error", data.message || (data.ok ? "Test email sent." : "Could not send the test."));
    } catch {
      flash("error", "Could not send the test. Check your connection and try again.");
    } finally {
      setBusy("");
    }
  }

  async function openReview() {
    if (problems.length) { flash("error", problems[0]); return; }
    setBusy("review");
    const id = await save();
    if (!id) { setBusy(""); return; }
    try {
      const data = await api<{ eligible: number }>("GET");
      if (!data.ok) { flash("error", "Could not check the recipient count."); return; }
      setReviewCount(data.eligible); setEligible(data.eligible);
      setConfirmed(false); setTyped(""); setReviewing(true); setNotice(null);
    } finally {
      setBusy("");
    }
  }

  async function send() {
    if (!form.id || reviewCount === null) return;
    setBusy("send");
    setNotice({ kind: "info", text: "Sending. Keep this page open until it finishes." });
    try {
      let data = await api<{ campaign: Campaign; counts: CampaignCounts; done: boolean }>("POST", {
        action: "send", id: form.id, content: contentOf(form), expectedCount: reviewCount, confirm: typed.trim(),
      });
      if (!data.ok) { flash("error", data.message || "Could not start the campaign."); setBusy(""); if (/changed/.test(data.message ?? "")) void openReview(); return; }
      setReviewing(false); setDirty(false); setView("detail");
      setDetail({ campaign: data.campaign, counts: data.counts, failures: [], stats: null });
      let guard = 0;
      while (!data.done && guard++ < 500) {
        flash("info", `Sending… ${data.counts.sent + data.counts.failed + data.counts.skipped} of ${data.counts.total} done.`);
        data = await api("POST", { action: "continue", id: form.id });
        if (!data.ok) { flash("error", data.message || "Sending paused. Open the campaign and choose Continue sending."); break; }
        setDetail((current) => (current ? { ...current, campaign: data.campaign, counts: data.counts } : current));
      }
      if (data.ok && data.done) flash("success", "Campaign sent.");
      const fresh = await api<Detail>("GET", undefined, `?id=${encodeURIComponent(form.id)}`);
      if (fresh.ok) setDetail(fresh);
    } catch {
      flash("error", "Connection lost while sending. Open the campaign and choose Continue sending. No one will be emailed twice.");
    } finally {
      setBusy("");
      void loadList();
    }
  }

  async function resume(id: string) {
    setBusy("send");
    try {
      let data = await api<{ campaign: Campaign; counts: CampaignCounts; done: boolean }>("POST", { action: "continue", id });
      let guard = 0;
      while (data.ok && !data.done && guard++ < 500) {
        setDetail((current) => (current ? { ...current, campaign: data.campaign, counts: data.counts } : current));
        flash("info", `Sending… ${data.counts.sent + data.counts.failed + data.counts.skipped} of ${data.counts.total} done.`);
        data = await api("POST", { action: "continue", id });
      }
      if (!data.ok) flash("error", data.message || "Sending paused.");
      else flash("success", "Campaign sent.");
      const fresh = await api<Detail>("GET", undefined, `?id=${encodeURIComponent(id)}`);
      if (fresh.ok) setDetail(fresh);
    } catch {
      flash("error", "Connection lost. Try Continue sending again.");
    } finally {
      setBusy("");
      void loadList();
    }
  }

  async function duplicate(id: string) {
    setBusy("copy");
    try {
      const data = await api<{ campaign: Campaign }>("POST", { action: "duplicate", id });
      if (data.ok) { setForm(fromCampaign(data.campaign)); setDirty(false); setView("edit"); flash("success", "Copy created as a new draft."); void loadList(); }
      else flash("error", data.message || "Could not copy.");
    } finally { setBusy(""); }
  }

  async function removeDraft() {
    if (!form.id) { setView("list"); return; }
    if (!window.confirm("Delete this draft? This cannot be undone.")) return;
    setBusy("delete");
    try {
      const data = await api("POST", { action: "delete", id: form.id });
      if (data.ok) { setView("list"); setDirty(false); flash("success", "Draft deleted."); void loadList(); }
      else flash("error", data.message || "Could not delete.");
    } finally { setBusy(""); }
  }

  function wrapSelection(before: string, after = before, placeholder = "text") {
    const area = bodyRef.current;
    if (!area) return;
    const { selectionStart: start, selectionEnd: end, value } = area;
    const selected = value.slice(start, end) || placeholder;
    update("body", `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`);
    requestAnimationFrame(() => { area.focus(); area.setSelectionRange(start + before.length, start + before.length + selected.length); });
  }

  function insertLine(prefix: string, placeholder: string) {
    const area = bodyRef.current;
    if (!area) return;
    const { selectionStart: start, value } = area;
    const needsBreak = start > 0 && value[start - 1] !== "\n" ? "\n\n" : "";
    const text = `${needsBreak}${prefix}${placeholder}\n\n`;
    update("body", `${value.slice(0, start)}${text}${value.slice(start)}`);
    requestAnimationFrame(() => { area.focus(); });
  }

  const canSendTyped = typed.trim() === "SEND" && confirmed && reviewCount !== null && reviewCount > 0;
  const statusLabel = useMemo(() => ({ draft: "Draft", sending: "Sending", sent: "Sent" }), []);

  /* ---------- Views ---------- */

  const noticeEl = notice ? (
    <p className={`cmp-notice cmp-notice--${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"} aria-live="polite">{notice.text}</p>
  ) : null;

  return (
    <main className="admin-shell cmp">
      <div className="admin-top">
        <a className="admin-brand" href="/">CLAUDVIA</a>
        <a className="admin-logout" href="/admin">Back to updates studio</a>
      </div>

      <header className="admin-heading">
        <p className="eyebrow">PRIVATE WORKSPACE</p>
        <h1>Email campaigns.</h1>
        <p className="admin-muted">Write an email and send it to confirmed newsletter subscribers. Nothing written here is published on the website.</p>
      </header>

      {!emailReady && <p className="cmp-notice cmp-notice--error" role="alert">Email sending is not set up on the server, so test and real sends are unavailable. Add BREVO_API_KEY and EMAIL_FROM in Vercel.</p>}

      {view === "list" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Campaigns</h2>
              <p className="admin-hint">{eligible === null ? "Checking subscribers…" : `${eligible} confirmed subscriber${eligible === 1 ? "" : "s"} would receive a campaign today.`}</p>
            </div>
            <ActionButton onClick={startNew}>New campaign</ActionButton>
          </div>
          {noticeEl}
          {loading ? (
            <div className="cmp-skeletons" aria-label="Loading campaigns"><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>
          ) : campaigns.length === 0 ? (
            <p className="admin-empty">No campaigns yet. Choose New campaign to write your first email.</p>
          ) : (
            <div className="admin-list">
              {campaigns.map((item) => (
                <article className="admin-list-item" key={item.id}>
                  <div>
                    <span className={`admin-status cmp-status cmp-status--${item.status}`}>{statusLabel[item.status]}</span>
                    <h3>{item.subject || "Untitled draft"}</h3>
                    <p className="admin-hint">
                      {item.status === "draft" ? `Edited ${when(item.updatedAt)}` : item.status === "sending" ? `Started ${when(item.sendStartedAt)}` : `Sent ${when(item.completedAt)} to ${item.recipientsTotal} subscriber${item.recipientsTotal === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <div className="admin-item-actions">
                    <button onClick={() => void openCampaign(item)}>{item.status === "draft" ? "Edit" : "View"}</button>
                    <button onClick={() => void duplicate(item.id)} disabled={busy === "copy"}>Duplicate</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {view === "edit" && (
        <div className="cmp-layout">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>{form.id ? "Edit draft" : "New campaign"}</h2>
                <p className="admin-hint">{dirty ? "Unsaved changes" : form.id ? "All changes saved" : "Not saved yet"}</p>
              </div>
              <button className="admin-text-button" type="button" onClick={() => { if (!dirty || window.confirm("Leave without saving your changes?")) { setView("list"); setDirty(false); setNotice(null); void loadList(); } }}>All campaigns</button>
            </div>

            <form className="admin-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
              <label>Subject
                <input value={form.subject} maxLength={150} onChange={(event) => update("subject", event.target.value)} placeholder="What the email is about" />
              </label>
              <label>Preview text
                <input value={form.previewText} maxLength={180} onChange={(event) => update("previewText", event.target.value)} placeholder="The grey line shown next to the subject in the inbox" />
              </label>
              <div className="cmp-field">
                <span className="cmp-label">Main message</span>
                <div className="cmp-toolbar" role="toolbar" aria-label="Formatting">
                  <button type="button" onClick={() => insertLine("# ", "Heading")}>Heading</button>
                  <button type="button" onClick={() => insertLine("## ", "Subheading")}>Subheading</button>
                  <button type="button" onClick={() => wrapSelection("**")}><strong>Bold</strong></button>
                  <button type="button" onClick={() => wrapSelection("[", "](https://)", "link text")}>Link</button>
                  <button type="button" onClick={() => insertLine("- ", "List item")}>List</button>
                  <button type="button" onClick={() => insertLine("---", "")}>Divider</button>
                </div>
                <textarea ref={bodyRef} rows={14} value={form.body} maxLength={20000} onChange={(event) => update("body", event.target.value)} aria-label="Main message" />
                <p className="admin-hint">Paste plain text and add formatting with the buttons above. Links must start with https://.</p>
              </div>

              <fieldset className="cmp-group">
                <legend>Call-to-action button</legend>
                <label>Button text
                  <input value={form.ctaLabel} maxLength={40} onChange={(event) => update("ctaLabel", event.target.value)} placeholder="Read the announcement" />
                </label>
                <label>Button link
                  <input value={form.ctaUrl} inputMode="url" onChange={(event) => update("ctaUrl", event.target.value)} placeholder="https://" />
                </label>
              </fieldset>

              <fieldset className="cmp-group">
                <legend>Social links (optional)</legend>
                {form.socialLinks.map((link, index) => (
                  <div className="cmp-social" key={index}>
                    <input aria-label={`Social link ${index + 1} name`} value={link.label} maxLength={30} placeholder="Name, e.g. X" onChange={(event) => update("socialLinks", form.socialLinks.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)))} />
                    <input aria-label={`Social link ${index + 1} address`} value={link.url} inputMode="url" placeholder="https://" onChange={(event) => update("socialLinks", form.socialLinks.map((item, i) => (i === index ? { ...item, url: event.target.value } : item)))} />
                    <button type="button" className="admin-text-button" onClick={() => update("socialLinks", form.socialLinks.filter((_, i) => i !== index))}>Remove</button>
                  </div>
                ))}
                {form.socialLinks.length < 6 && <button type="button" className="admin-text-button cmp-add" onClick={() => update("socialLinks", [...form.socialLinks, { label: "", url: "" }])}>Add a social link</button>}
              </fieldset>

              <fieldset className="cmp-group">
                <legend>Footer</legend>
                <label>Note above the footer links (optional)
                  <textarea rows={2} maxLength={400} value={form.footerNote} onChange={(event) => update("footerNote", event.target.value)} />
                </label>
                <label>Address or contact line (optional)
                  <input value={form.addressLine} maxLength={200} onChange={(event) => update("addressLine", event.target.value)} />
                </label>
                <p className="admin-hint">Every email already includes why the person received it, a working unsubscribe link and your Privacy Policy link.</p>
              </fieldset>

              {problems.length > 0 && <ul className="cmp-problems" aria-label="Things to fix before sending">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
              {noticeEl}

              <div className="admin-actions">
                <ActionButton type="submit" busy={busy === "save"} className="button button--quiet">Save draft</ActionButton>
                <ActionButton type="button" busy={busy === "test"} className="button button--quiet" onClick={() => void sendTest()} disabled={problems.length > 0 || !emailReady}>Send test to me</ActionButton>
                <ActionButton type="button" busy={busy === "review" || busy === "save"} onClick={() => void openReview()} disabled={problems.length > 0 || !emailReady}>Review and send</ActionButton>
                <button type="button" className="admin-text-button cmp-danger" onClick={() => void removeDraft()}>{form.id ? "Delete draft" : "Discard"}</button>
              </div>
            </form>
          </section>

          <section className="admin-panel cmp-preview">
            <div className="admin-panel-heading">
              <h2>Preview</h2>
              <div className="admin-filters" role="group" aria-label="Preview size">
                <button className={device === "desktop" ? "is-active" : ""} type="button" onClick={() => setDevice("desktop")}>Desktop</button>
                <button className={device === "mobile" ? "is-active" : ""} type="button" onClick={() => setDevice("mobile")}>Mobile</button>
              </div>
            </div>
            <p className="admin-hint">Inbox line: <strong>{form.subject || "Subject"}</strong>{form.previewText ? ` – ${form.previewText}` : ""}</p>
            <div className={`cmp-frame cmp-frame--${device}`}>
              {preview ? <iframe title="Email preview" sandbox="" srcDoc={preview.html} /> : <div className="cmp-skeletons"><span className="skeleton" /><span className="skeleton" /></div>}
            </div>
          </section>

          {reviewing && (
            <div className="cmp-modal" role="dialog" aria-modal="true" aria-labelledby="cmp-review-title">
              <div className="cmp-modal__card">
                <h2 id="cmp-review-title">Review before sending</h2>
                <dl className="cmp-review">
                  <div><dt>Subject</dt><dd>{form.subject}</dd></div>
                  <div><dt>Recipients</dt><dd><strong>{reviewCount}</strong> confirmed subscriber{reviewCount === 1 ? "" : "s"}. Pending and unsubscribed addresses are excluded, and account holders are not included.</dd></div>
                  <div><dt>Button</dt><dd>{form.ctaLabel ? `${form.ctaLabel} → ${form.ctaUrl}` : "None"}</dd></div>
                </dl>
                {reviewCount === 0 ? <p className="cmp-notice cmp-notice--error">There are no confirmed subscribers yet, so there is no one to send to.</p> : (
                  <>
                    <label className="cmp-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I have previewed this email and sent myself a test.</label>
                    <label className="cmp-confirm">Type <strong>SEND</strong> to confirm
                      <input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" />
                    </label>
                    <p className="admin-hint">This sends to real people and cannot be undone. A campaign can only be sent once.</p>
                  </>
                )}
                {noticeEl}
                <div className="admin-actions">
                  <ActionButton busy={busy === "send"} disabled={!canSendTyped} onClick={() => void send()}>Send to {reviewCount ?? 0} subscriber{reviewCount === 1 ? "" : "s"}</ActionButton>
                  <button type="button" className="button button--quiet" disabled={busy === "send"} onClick={() => setReviewing(false)}>Go back</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {view === "detail" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{detail?.campaign.subject || "Campaign"}</h2>
              {detail && <p className="admin-hint">{detail.campaign.status === "sent" ? `Sent ${when(detail.campaign.completedAt)}` : `Started ${when(detail.campaign.sendStartedAt)}`}</p>}
            </div>
            <button className="admin-text-button" type="button" onClick={() => { setView("list"); setNotice(null); setDetail(null); void loadList(); }}>All campaigns</button>
          </div>
          {noticeEl}
          {!detail ? <div className="cmp-skeletons"><span className="skeleton" /><span className="skeleton" /></div> : (
            <>
              <div className="cmp-stats">
                <div><strong>{detail.counts.sent}</strong><span>Sent</span></div>
                <div><strong>{detail.counts.queued + detail.counts.sending}</strong><span>Waiting</span></div>
                <div><strong>{detail.counts.failed}</strong><span>Failed</span></div>
                <div><strong>{detail.counts.skipped}</strong><span>Skipped</span></div>
              </div>
              {detail.campaign.status === "sending" && busy !== "send" && (
                <div className="admin-actions"><ActionButton onClick={() => void resume(detail.campaign.id)}>Continue sending</ActionButton><p className="admin-hint">Sending stopped before everyone was reached. Continuing never emails the same person twice.</p></div>
              )}
              {detail.stats ? (
                <>
                  <h3 className="cmp-sub">Delivery report from Brevo</h3>
                  <div className="cmp-stats">
                    <div><strong>{detail.stats.delivered}</strong><span>Delivered</span></div>
                    <div><strong>{detail.stats.uniqueOpens}</strong><span>Opened</span></div>
                    <div><strong>{detail.stats.uniqueClicks}</strong><span>Clicked</span></div>
                    <div><strong>{detail.stats.bounces + detail.stats.blocked}</strong><span>Bounced or blocked</span></div>
                  </div>
                  <p className="admin-hint">Opens are approximate because some inboxes hide them. Figures can lag by a few minutes.</p>
                </>
              ) : detail.campaign.status !== "draft" && <p className="admin-hint">Detailed delivery figures are not available right now. The counts above come from our own send log.</p>}
              {detail.failures.length > 0 && (
                <>
                  <h3 className="cmp-sub">Not delivered</h3>
                  <ul className="cmp-failures">{detail.failures.map((failure) => <li key={failure.email}><strong>{failure.email}</strong><span>{failure.error}</span></li>)}</ul>
                </>
              )}
            </>
          )}
        </section>
      )}

      <p className="admin-footer">Claudvia · Built Beyond Limits.</p>
    </main>
  );
}
