import type { Metadata } from "next";
import { SignupForm } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT</p>
        <h1>Create your account.</h1>
        <p>Set up your Claudvia account and verify your email address to get started.</p>
        <SignupForm />
      </div>
    </section>
  );
}
