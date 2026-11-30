import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT RECOVERY</p>
        <h1>Reset your password.</h1>
        <p>We'll send a secure reset link and a six-digit code to the email address on your account.</p>
        <ForgotPasswordForm />
      </div>
    </section>
  );
}
