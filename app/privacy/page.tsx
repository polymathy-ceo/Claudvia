import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_UPDATED_LABEL, PRIVACY_VERSION } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal data Claudvia collects through its website and accounts, why, who handles it, and the choices you have.",
};

export default function PrivacyPage() {
  return (
    <>
      <section className="page-hero page-hero--short">
        <div className="container page-hero__inner">
          <p className="eyebrow">Privacy Policy</p>
          <h1>Data handled<br /><span>with care.</span></h1>
          <p>Version {PRIVACY_VERSION}. Last updated {POLICY_UPDATED_LABEL}.</p>
        </div>
      </section>
      <section className="section">
        <article className="container article-content">
          <div className="prose article-prose">
            <section>
              <h2>Who we are</h2>
              <p>Claudvia runs this website. In this policy, “we” means Claudvia. To reach us about your data, use the <Link href="/contact">Contact page</Link>.</p>
            </section>
            <section>
              <h2>What we collect, and why</h2>
              <p><strong>Account.</strong> When you create an account we store your name, email address, a securely scrambled (hashed) version of your password, whether your email is verified, account timestamps, your optional security-email choice, and which version of the Terms and Privacy Policy you accepted and when. We never store your original password. We use this to run your account and keep it secure.</p>
              <p><strong>Email subscription.</strong> If you subscribe to company updates, we store your email address, your subscription status, when you consented and which wording you agreed to. The address becomes active only after you confirm it through an emailed link.</p>
              <p><strong>Contact form.</strong> If you write to us, we receive your name, email address, the type of inquiry and your message, and we use them to reply.</p>
              <p><strong>Technical data.</strong> To protect the site from abuse we limit how often forms can be used, using hashed identifiers instead of storing your raw email address or IP address in that table. Our hosting provider may keep standard connection logs.</p>
            </section>
            <section>
              <h2>Sign-in and cookies</h2>
              <p>When you sign in, we set a cookie that keeps you signed in for up to 30 days. It cannot be read by scripts on the page. We store only a hash of the session token, signing out ends the session, and resetting your password ends all your sessions. We also set a small cookie to remember a confirmed email subscription on your device, and use short-lived browser storage to avoid replaying the opening animation. We do not use advertising or tracking cookies, and we do not run third-party analytics on this site.</p>
            </section>
            <section>
              <h2>Emails we send</h2>
              <p><strong>Account emails</strong> (verification, password reset, password-change notices) are needed to run and protect your account. Verification and reset links and codes expire after 30 minutes, and we store only hashes of them.</p>
              <p><strong>Company updates and announcements</strong> go only to people who subscribed and confirmed. Newsletter subscribers and account holders are separate lists: creating an account does not subscribe you, and subscribing does not create an account. Every update email has an unsubscribe link that works without signing in. Once you unsubscribe you are excluded from later campaigns.</p>
              <p><strong>Security-education emails</strong> go only to verified account holders who chose to receive them, and you can change that choice from your account page.</p>
            </section>
            <section>
              <h2>Who handles your data</h2>
              <p>We use a small number of providers to run the site: Vercel for hosting, Neon for the database, and Brevo to deliver email. They process data for us to provide those services, and some may do so outside your country. We do not sell your personal data and we do not share it for advertising.</p>
            </section>
            <section>
              <h2>How long we keep it</h2>
              <p>We keep account details while your account exists. Unsubscribed addresses are kept as a record that you opted out, so you are not emailed again. Contact messages are kept for as long as needed to answer you and keep a record of the conversation. If you ask us to delete your data, we will, except where we must keep something for security or legal reasons.</p>
            </section>
            <section>
              <h2>Your choices</h2>
              <p>You can ask us to give you a copy of your data, correct it, or delete it, and you can object to or limit how we use it, using the <Link href="/contact">Contact page</Link>. You can unsubscribe from updates at any time with the link in any update email. You can also change your security-email choice from your account. If you are unhappy with how we handle your data, you can complain to your local data protection authority.</p>
            </section>
            <section>
              <h2>Changes</h2>
              <p>When we change this policy we will update the date and version above. Your account records which version you acknowledged when you signed up, so you can see it in your account.</p>
              <p>You can also read our <Link href="/terms">Terms of Service</Link>.</p>
            </section>
          </div>
        </article>
      </section>
    </>
  );
}
