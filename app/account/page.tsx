import type { Metadata } from "next";
import { AccountHome } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage your Claudvia account and email preferences.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT</p>
        <h1>Your account.</h1>
        <p>One place for your Claudvia sign-in, account details and security email preferences.</p>
        <AccountHome />
      </div>
    </section>
  );
}
