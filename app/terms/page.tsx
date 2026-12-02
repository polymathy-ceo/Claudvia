import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_UPDATED_LABEL, TERMS_VERSION } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using the Claudvia website, creating an account and subscribing to Claudvia emails.",
};

export default function TermsPage() {
  return (
    <>
      <section className="page-hero page-hero--short">
        <div className="container page-hero__inner">
          <p className="eyebrow">Terms of Service</p>
          <h1>Clear terms,<br /><span>plainly written.</span></h1>
          <p>Version {TERMS_VERSION}. Last updated {POLICY_UPDATED_LABEL}.</p>
        </div>
      </section>
      <section className="section">
        <article className="container article-content">
          <div className="prose article-prose">
            <section>
              <h2>Using this website</h2>
              <p>These terms apply when you use the Claudvia website, create a Claudvia account, subscribe to Claudvia emails or contact us through the site. By creating an account you agree to these terms. You can read most of the site without an account.</p>
              <p>Please use the site lawfully and in good faith. Do not try to break, overload or gain unauthorised access to the site, its accounts or its data, and do not use it to send spam or harmful content.</p>
            </section>
            <section>
              <h2>Your account</h2>
              <p>You can create an account with your name, a valid email address and a password. You must confirm your email address before the account is active. You are responsible for keeping your password private and for what happens under your account. Tell us through the <Link href="/contact">Contact page</Link> if you think someone else has access to it.</p>
              <p>Give accurate details and keep one account per person. We may suspend or close an account that is used to abuse the site or other people, or that breaks these terms.</p>
              <p>You can ask us to delete your account at any time through the Contact page. See the <Link href="/privacy">Privacy Policy</Link> for what happens to your data.</p>
            </section>
            <section>
              <h2>Emails from Claudvia</h2>
              <p>Claudvia sends two different kinds of email. Account emails, such as email verification, password reset and password-change notices, are part of running your account and security. Company updates and announcements are sent only to people who subscribed on the website and confirmed their address. Optional security-education emails go only to account holders who chose to receive them.</p>
              <p>Every company update email contains an unsubscribe link, and you can leave at any time. Unsubscribing from updates does not close an account, and having an account does not subscribe you to updates.</p>
            </section>
            <section>
              <h2>Content on the site</h2>
              <p>The Claudvia name, logo, website design, text and other content belong to Claudvia or its licensors. You may read and share links to the site for personal and non-commercial use. Please do not copy, republish or sell our content without permission.</p>
              <p>If you send us a message, you keep ownership of it, and you allow us to use it to reply to you and to run the service.</p>
            </section>
            <section>
              <h2>What we offer, and its limits</h2>
              <p>Claudvia is an early-stage technology company. The information on this site describes what we are building and the status of each project. We work to keep it accurate and up to date, but it is provided as general information and not as a promise that a product, feature or date will be delivered.</p>
              <p>The site is provided as it is. We aim to keep it available and secure, but we cannot guarantee it will always be uninterrupted or error-free. To the extent the law allows, Claudvia is not liable for indirect or consequential loss arising from use of the site. Nothing in these terms limits any right you have by law that cannot be limited.</p>
            </section>
            <section>
              <h2>Changes to these terms</h2>
              <p>We may update these terms and the Privacy Policy as the site grows. Each version has a date. When you create an account we record the version you agreed to and when. If we make a material change, we will publish it on this page and may tell account holders by email.</p>
            </section>
            <section>
              <h2>Contact</h2>
              <p>Questions about these terms? Use the <Link href="/contact">Contact page</Link>.</p>
            </section>
          </div>
        </article>
      </section>
    </>
  );
}
