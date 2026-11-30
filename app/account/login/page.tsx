import type { Metadata } from "next";
import { LoginForm } from "@/components/account-center";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ password?: string }> };

export default async function AccountLoginPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <section className="page-hero page-hero--short account-page">
      <div className="container page-hero__inner">
        <p className="eyebrow">CLAUDVIA / ACCOUNT</p>
        <h1>Welcome back.</h1>
        <p>Sign in to access your Claudvia account.</p>
        <LoginForm notice={params.password === "changed" ? "Your password has been changed. Sign in with your new password." : ""} />
      </div>
    </section>
  );
}
