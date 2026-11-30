import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy overview",
  description: "A plain-language overview of the data handled by Claudvia's website and accounts.",
};

export default function PrivacyPage() {
  return (
    <>
      <section className="page-hero page-hero--short">
        <div className="container page-hero__inner">
          <p className="eyebrow">Privacy overview</p>
          <h1>Data handled<br /><span>with care.</span></h1>
          <p>This is an initial technical overview of the intended website data flows, not a final legal privacy notice.</p>
        </div>
      </section>
      <section className="section">
        <article className="container article-content">
          <div className="prose article-prose">
            <section>
              <h2>Information you provide</h2>
              <p>If you create a Claudvia account, the system stores your name, email address, a securely derived password hash, email-verification status, account timestamps, and your optional security-email preference with its opt-in timestamp. Your original password is not stored.</p>
              <p>If you use the email subscription form, the system is designed to store your email address, subscription status, consent timestamp, and the version of the consent text you accepted. Your address becomes active only after you confirm through an emailed link.</p>
              <p>If you send a contact inquiry, the form sends the name, reply email, inquiry type, and message to the configured business inbox.</p>
            </section>
            <section>
              <h2>Account verification and security</h2>
              <p>Account verification and password-reset messages provide a one-time link and a six-digit code. Only hashes of those verification and reset credentials are stored. They expire after 30 minutes, and code attempts are limited.</p>
              <p>Signed-in accounts use a 30-day HTTP-only session cookie. The database stores a hash of the session token rather than the cookie value. Signing out revokes the session; a password reset revokes existing sessions.</p>
              <p>Rate-limit buckets use hashed identifiers rather than storing raw email addresses or client IP addresses in the rate-limit table. Technical hosting logs may still process connection metadata, depending on the hosting provider.</p>
            </section>
            <section>
              <h2>Messages and email choices</h2>
              <p>Essential account emails include verification, password-reset instructions, verification confirmation, and password-change notices. These are necessary to operate and protect an account.</p>
              <p>Optional security education emails are separate from essential account notices. They are sent only to verified account holders who actively opt in. That preference can be changed from the signed-in account page.</p>
              <p>Confirmed newsletter subscribers may receive company updates. Every newsletter update email is designed to include an unsubscribe link. Unsubscribing changes the subscription status so the address is excluded from later update broadcasts.</p>
            </section>
            <section>
              <h2>Service providers and storage</h2>
              <p>The current technical implementation uses Vercel for hosting, Neon PostgreSQL for persistent account and subscription data, and Brevo for transactional email delivery. These providers may process data in locations outside the user's country. Their current terms, data-processing commitments, and applicable cross-border transfer requirements should be reviewed by the responsible operator.</p>
            </section>
            <section>
              <h2>Before public launch</h2>
              <p>This page must be completed with the responsible operator's legal and contact details, purposes and legal bases, retention periods, applicable rights and complaint routes, provider disclosures, and a procedure for privacy requests. Do not treat this initial technical summary as a complete compliance statement.</p>
              <p>For now, use the <Link href="/contact">Contact page</Link> to make a privacy request, including an account-data or deletion request. A dedicated privacy contact channel should be published before the public site begins collecting account information at scale.</p>
            </section>
          </div>
        </article>
      </section>
    </>
  );
}
