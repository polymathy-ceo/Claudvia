import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string; email?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT RECOVERY</p>
        <h1>Choose a new password.</h1>
        <p>Reset your account password using the secure link or the six-digit code sent to your email.</p>
        <ResetPasswordForm token={params.token || ""} initialEmail={params.email || ""} />
      </div>
    </section>
  );
}
