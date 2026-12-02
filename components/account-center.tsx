"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/policies";

type ApiResult = {
  ok?: boolean;
  message?: string;
  authenticated?: boolean;
  account?: {
    id: string;
    name: string;
    email: string;
    emailVerifiedAt: number | null;
    securityEmailOptIn: boolean;
    termsVersion: string | null;
    termsAcceptedAt: number | null;
    privacyVersion: string | null;
    privacyAcknowledgedAt: number | null;
  } | null;
  securityEmailOptIn?: boolean;
};

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(timestamp);
}

async function send(path: string, body: Record<string, unknown> = {}): Promise<ApiResult> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({})) as ApiResult;
  if (!response.ok || !result.ok) {
    throw new Error(result.message || "We could not complete that request.");
  }
  return result;
}

function FormMessage({ children, success = false }: { children: string; success?: boolean }) {
  return <p className={`account-message${success ? " account-message--success" : " account-message--error"}`} role={success ? "status" : "alert"}>{children}</p>;
}

function PasswordInput(props: { value: string; onChange: (value: string) => void; autoComplete: string; minLength?: number }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="account-password">
      <input type={shown ? "text" : "password"} autoComplete={props.autoComplete} minLength={props.minLength} maxLength={200} value={props.value} onChange={(event) => props.onChange(event.target.value)} required />
      <button type="button" className="account-password__toggle" onClick={() => setShown((value) => !value)} aria-pressed={shown}>{shown ? "Hide" : "Show"}</button>
    </span>
  );
}

export function AccountHome() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [account, setAccount] = useState<ApiResult["account"]>(null);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/account/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: ApiResult) => {
        if (active) {
          setAccount(result.authenticated ? result.account ?? null : null);
          if (result.ok === false) setMessage(result.message || "We could not load your account right now.");
        }
      })
      .catch(() => {
        if (active) setMessage("We could not load your account right now. Please refresh the page.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, []);

  async function updatePreference(enabled: boolean) {
    if (!account) return;
    const previous = account.securityEmailOptIn;
    setAccount({ ...account, securityEmailOptIn: enabled });
    setMessage("");
    try {
      await send("/api/account/preferences", { securityEmailOptIn: enabled });
      setMessage("Your email preference has been updated.", true);
    } catch (error) {
      setAccount({ ...account, securityEmailOptIn: previous });
      setMessage(error instanceof Error ? error.message : "Could not update your preference.");
    }
  }

  async function logout() {
    setBusy(true);
    setMessage("");
    try {
      await send("/api/account/logout");
      setAccount(null);
      router.push("/account/login");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return <div className="account-card"><p className="account-muted">Loading your account…</p></div>;
  }

  if (!account) {
    return (
      <div className="account-card">
        <p className="account-card__intro">Create a Claudvia account to be ready for future products, services and member features.</p>
        <div className="account-actions">
          <Link className="button button--light" href="/account/signup">Create an account <span aria-hidden="true">→</span></Link>
          <Link className="button button--quiet" href="/account/login">Sign in</Link>
        </div>
        {message && <FormMessage success={ok}>{message}</FormMessage>}
        <p className="account-footnote">Already registered? <Link href="/account/login">Sign in to your account</Link>.</p>
      </div>
    );
  }

  return (
    <div className="account-card">
      <p className="eyebrow">Your Claudvia account</p>
      <h2>Hey {account.name}.</h2>
      <p className="account-muted">Your email address is verified and your account is active.</p>
      <div className="account-detail">
        <span>Email address</span>
        <strong>{account.email}</strong>
      </div>
      <div className="account-detail">
        <span>Policies</span>
        {account.termsAcceptedAt && account.privacyAcknowledgedAt ? (
          <strong>
            Terms of Service ({account.termsVersion}) accepted on {formatDate(account.termsAcceptedAt)}. Privacy Policy ({account.privacyVersion}) acknowledged on {formatDate(account.privacyAcknowledgedAt)}.
          </strong>
        ) : (
          <strong>Your account was created before policy acceptance was recorded. Read the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link> any time.</strong>
        )}
      </div>
      <div className="account-preference">
        <label>
          <input
            type="checkbox"
            checked={account.securityEmailOptIn}
            onChange={(event) => void updatePreference(event.target.checked)}
          />
          <span>
            <strong>Occasional security updates</strong>
            <small>Receive practical security tips and important Claudvia security developments. This is optional and separate from essential account alerts.</small>
          </span>
        </label>
      </div>
      {message && <FormMessage success={ok}>{message}</FormMessage>}
      <div className="account-actions">
        <button className="button button--quiet" type="button" onClick={() => void logout()} disabled={busy} aria-busy={busy}>{busy ? "Signing out…" : "Sign out"}</button>
      </div>
    </div>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [securityEmailOptIn, setSecurityEmailOptIn] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acknowledgePrivacy, setAcknowledgePrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!acceptTerms || !acknowledgePrivacy) {
      setMessage("Please agree to the Terms of Service and acknowledge the Privacy Policy to create your account.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await send("/api/account/signup", {
        name, email, password, securityEmailOptIn,
        acceptTerms, acknowledgePrivacy, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION,
      });
      setMessage(result.message || "Check your inbox for a verification email.", true);
      router.push(`/account/verify?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card">
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">Your name
          <input autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="account-field">Email address
          <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="account-field">Password
          <PasswordInput autoComplete="new-password" minLength={12} value={password} onChange={setPassword} />
          <small>Use at least 12 characters. A unique password is best.</small>
        </label>
        <label className="account-check">
          <input type="checkbox" checked={securityEmailOptIn} onChange={(event) => setSecurityEmailOptIn(event.target.checked)} />
          <span>Send me occasional security tips and Claudvia security updates. I can change this preference later.</span>
        </label>
        <label className="account-check">
          <input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} required />
          <span>I agree to the <Link href="/terms" target="_blank" rel="noopener">Terms of Service</Link> (version {TERMS_VERSION}).</span>
        </label>
        <label className="account-check">
          <input type="checkbox" checked={acknowledgePrivacy} onChange={(event) => setAcknowledgePrivacy(event.target.checked)} required />
          <span>I have read and acknowledge the <Link href="/privacy" target="_blank" rel="noopener">Privacy Policy</Link> (version {PRIVACY_VERSION}).</span>
        </label>
        <button className="button button--light" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Creating account…" : "Create account"}</button>
      </form>
      {message && <FormMessage success={ok}>{message}</FormMessage>}
      <p className="account-footnote">Need another verification email? <Link href={`/account/verify?email=${encodeURIComponent(email.trim().toLowerCase())}`}>Verify your email</Link>.</p>
      <p className="account-footnote">Already have an account? <Link href="/account/login">Sign in</Link>.</p>
    </div>
  );
}

export function LoginForm({ notice = "" }: { notice?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await send("/api/account/login", { email, password });
      router.replace("/account");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card">
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">Email address
          <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="account-field">Password
          <PasswordInput autoComplete="current-password" value={password} onChange={setPassword} />
        </label>
        <button className="button button--light" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      {notice && !message && <FormMessage success>{notice}</FormMessage>}
      {message && <FormMessage success={ok}>{message}</FormMessage>}
      <p className="account-footnote"><Link href="/account/forgot-password">Forgot your password?</Link></p>
      <p className="account-footnote">Need to verify your email? <Link href={`/account/verify${email.trim() ? `?email=${encodeURIComponent(email.trim().toLowerCase())}` : ""}`}>Verify your account</Link>.</p>
      <p className="account-footnote">New to Claudvia? <Link href="/account/signup">Create an account</Link>.</p>
    </div>
  );
}

export function VerificationForm({ token = "", initialEmail = "" }: { token?: string; initialEmail?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };

  async function finish(path: string, body: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const result = await send(path, body);
      setMessage(result.message || "Your email is verified.", true);
      router.replace("/account?verified=1");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await finish("/api/account/verify-code", { email, code });
  }

  async function resend() {
    setBusy(true);
    setMessage("");
    try {
      const result = await send("/api/account/resend-verification", { email });
      setMessage(result.message || "If an unverified account exists, a new email has been sent.", true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not resend the email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card">
      {token && (
        <div className="account-verification-link">
          <p>A secure verification link was opened. Confirm below to verify your email address.</p>
          <button className="button button--light" type="button" disabled={busy} aria-busy={busy} onClick={() => void finish("/api/account/verify-link", { token })}>{busy ? "Verifying…" : "Verify email address"}</button>
        </div>
      )}
      <div className="account-divider">Or use your six-digit code</div>
      <form className="account-form" onSubmit={submitCode}>
        <label className="account-field">Email address
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="account-field">Verification code
          <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
        </label>
        <button className="button button--light" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Checking code…" : "Verify with code"}</button>
      </form>
      <div className="account-resend">
        <button className="account-text-button" type="button" onClick={() => void resend()} disabled={busy || !email.trim()}>Resend verification email</button>
      </div>
      {message && <FormMessage success={ok}>{message}</FormMessage>}
    </div>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await send("/api/account/forgot-password", { email });
      setMessage(result.message || "If an account exists, reset instructions have been sent.", true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not process that request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card">
      <p className="account-card__intro">Enter the email address associated with your account. We'll send a secure reset link and a six-digit code.</p>
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">Email address
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <button className="button button--light" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Sending…" : "Send reset instructions"}</button>
      </form>
      {message && <FormMessage success={ok}>{message}</FormMessage>}
      <p className="account-footnote">Received a reset code? <Link href={`/account/reset-password${email.trim() ? `?email=${encodeURIComponent(email.trim().toLowerCase())}` : ""}`}>Enter it here</Link>.</p>
      <p className="account-footnote"><Link href="/account/login">Return to sign in</Link>.</p>
    </div>
  );
}

export function ResetPasswordForm({ token = "", initialEmail = "" }: { token?: string; initialEmail?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessageText] = useState("");
  const [ok, setOk] = useState(false);
  const setMessage = (text: string, success = false) => { setMessageText(text); setOk(success); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const body = token ? { token, password } : { email, code, password };
      const result = await send("/api/account/reset-password", body);
      setMessage(result.message || "Your password has been changed.", true);
      router.replace("/account/login?password=changed");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The reset could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-card">
      <p className="account-card__intro">{token ? "Choose a new password for your Claudvia account." : "Enter the email address and six-digit reset code from your email."}</p>
      <form className="account-form" onSubmit={submit}>
        {!token && <>
          <label className="account-field">Email address
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="account-field">Six-digit reset code
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
          </label>
        </>}
        <label className="account-field">New password
          <PasswordInput autoComplete="new-password" minLength={12} value={password} onChange={setPassword} />
          <small>Use at least 12 characters.</small>
        </label>
        <button className="button button--light" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Updating password…" : "Set new password"}</button>
      </form>
      {message && <FormMessage success={ok}>{message}</FormMessage>}
      <p className="account-footnote"><Link href="/account/login">Return to sign in</Link>.</p>
    </div>
  );
}
