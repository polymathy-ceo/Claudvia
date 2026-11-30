import type { Metadata } from "next";
import { VerificationForm } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string; email?: string }> };

export default async function VerifyAccountPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT SECURITY</p>
        <h1>Verify your email.</h1>
        <p>Choose the secure link from your email or enter the six-digit code. Both methods expire after 30 minutes.</p>
        <VerificationForm token={params.token || ""} initialEmail={params.email || ""} />
      </div>
    </section>
  );
}
