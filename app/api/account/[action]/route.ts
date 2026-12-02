import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sendAccountVerifiedEmail, sendPasswordChangedEmail, sendPasswordResetEmail, sendVerificationEmail } from "@/lib/account-email";
import {
  accountCookie,
  accountExpiry,
  createAccountCode,
  createAccountLinkToken,
  createAccountSession,
  createOrRefreshPendingAccount,
  getAccountByEmail,
  getCurrentAccount,
  hashAccountCode,
  hashAccountPassword,
  publicAccount,
  resetPasswordByCode,
  resetPasswordByLink,
  revokeAccountSession,
  savePasswordResetChallenge,
  saveVerificationChallenge,
  setSecurityEmailPreference,
  sha256,
  verifyAccountByCode,
  verifyAccountByLink,
  verifyAccountPassword,
} from "@/lib/account-auth";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/policies";
import { getStore } from "@/lib/store";
import { createRateLimitBucket, getClientIp, isValidEmail } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ action: string }> };
type Input = Record<string, unknown>;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function readInput(request: Request): Promise<Input | null> {
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value as Input : null;
  } catch {
    return null;
  }
}

function error(message: string, status = 400) {
  return NextResponse.json({ ok: false, message }, { status });
}

function success(message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: true, message, ...extra });
}

async function limited(
  request: Request,
  scope: string,
  email: string,
  ipMaximum: number,
  emailMaximum: number,
  windowMs: number
): Promise<boolean> {
  const store = await getStore();
  const now = Date.now();
  const ipCount = await store.incrementRateLimit(
    createRateLimitBucket(`${scope}-ip`, getClientIp(request)), now, windowMs
  );
  if (ipCount > ipMaximum) return true;
  const emailCount = await store.incrementRateLimit(
    createRateLimitBucket(`${scope}-email`, email), now, windowMs
  );
  return emailCount > emailMaximum;
}

async function sendVerification(account: { id: string; name: string; email: string }) {
  const linkToken = createAccountLinkToken();
  const code = createAccountCode();
  const now = Date.now();
  await saveVerificationChallenge({
    accountId: account.id,
    linkTokenHash: sha256(linkToken),
    codeHash: hashAccountCode("verify", account.id, code),
    expiresAt: now + accountExpiry.verificationMs,
    createdAt: now,
  });
  await sendVerificationEmail({ name: account.name, email: account.email, linkToken, code });
}

async function signup(request: NextRequest) {
  const body = await readInput(request);
  if (!body) return error("Please submit a valid form.");

  const name = text(body.name);
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const securityEmailOptIn = body.securityEmailOptIn === true;
  const acceptTerms = body.acceptTerms === true;
  const acknowledgePrivacy = body.acknowledgePrivacy === true;
  const shownTermsVersion = text(body.termsVersion);
  const shownPrivacyVersion = text(body.privacyVersion);

  if (name.length < 1 || name.length > 80) return error("Enter a name between 1 and 80 characters.");
  if (!isValidEmail(email)) return error("Enter a valid email address.");
  if (password.length < 12 || password.length > 200) return error("Use a password between 12 and 200 characters.");
  // Acceptance is enforced here, not only in the form.
  if (!acceptTerms) return error("You must agree to the Terms of Service to create an account.");
  if (!acknowledgePrivacy) return error("You must acknowledge the Privacy Policy to create an account.");
  // The person must have seen the current wording. If the policies changed while the form was open, ask them to reload.
  if (shownTermsVersion !== TERMS_VERSION || shownPrivacyVersion !== PRIVACY_VERSION) {
    return error("Our Terms or Privacy Policy changed while this page was open. Please reload the page and review them before continuing.", 409);
  }
  if (await limited(request, "account-signup", email, 10, 4, 60 * 60 * 1000)) {
    return error("Too many attempts. Please try again later.", 429);
  }

  const passwordHash = await hashAccountPassword(password);
  const account = await createOrRefreshPendingAccount({
    id: randomUUID(), name, email, passwordHash, securityEmailOptIn,
    termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, now: Date.now(),
  });
  if (!account) return error("An account already exists for this email. Sign in or reset your password.", 409);

  try {
    await sendVerification({ id: account.id, name: account.name, email: account.email });
  } catch (cause) {
    console.error("Claudvia account verification email failed:", cause);
    return success("Your account was created, but the verification email could not be sent right now. Use “Resend verification email” on the next page.", { emailSent: false });
  }
  return success("Check your inbox. Your verification email contains a link and a six-digit code.");
}

async function login(request: NextRequest) {
  const body = await readInput(request);
  if (!body) return error("Please submit a valid form.");
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email) || !password || password.length > 200) return error("Enter your email address and password.");
  if (await limited(request, "account-login", email, 25, 8, 15 * 60 * 1000)) {
    return error("Too many sign-in attempts. Please try again in 15 minutes.", 429);
  }

  const account = await getAccountByEmail(email);
  if (!account || !(await verifyAccountPassword(password, account.passwordHash))) {
    return error("The email address or password is incorrect.", 401);
  }
  if (!account.emailVerifiedAt) {
    return error("Please verify your email address before signing in. You can request a new verification email from the verification page.", 403);
  }

  const session = await createAccountSession(account.id);
  const response = success("You're signed in.");
  response.cookies.set(accountCookie.name, session.value, {
    ...accountCookie.options,
    maxAge: session.maxAge,
  });
  return response;
}

async function verifyLink(request: NextRequest) {
  const body = await readInput(request);
  const token = text(body?.token);
  if (token.length < 30 || token.length > 200) return error("This verification link is invalid or has expired.", 400);
  if (await limited(request, "account-verify-link", token, 20, 20, 15 * 60 * 1000)) {
    return error("Too many attempts. Please try again later.", 429);
  }
  const account = await verifyAccountByLink(sha256(token), Date.now());
  if (!account) return error("This verification link is invalid or has expired.", 400);

  const session = await createAccountSession(account.id);
  try {
    await sendAccountVerifiedEmail(account.name, account.email);
  } catch (cause) {
    console.error("Claudvia account verified email failed:", cause);
  }
  const response = success("Your email is verified. Welcome to Claudvia.", { account: publicAccount(account) });
  response.cookies.set(accountCookie.name, session.value, { ...accountCookie.options, maxAge: session.maxAge });
  return response;
}

async function verifyCode(request: NextRequest) {
  const body = await readInput(request);
  const email = text(body?.email).toLowerCase();
  const code = text(body?.code);
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) return error("Enter your email address and the six-digit code.");
  if (await limited(request, "account-verify", email, 25, 12, 15 * 60 * 1000)) {
    return error("Too many attempts. Please try again later.", 429);
  }
  const account = await verifyAccountByCode(email, code, Date.now());
  if (!account) return error("That code is invalid or has expired. You can request a new verification email.", 400);

  const session = await createAccountSession(account.id);
  try {
    await sendAccountVerifiedEmail(account.name, account.email);
  } catch (cause) {
    console.error("Claudvia account verified email failed:", cause);
  }
  const response = success("Your email is verified. Welcome to Claudvia.", { account: publicAccount(account) });
  response.cookies.set(accountCookie.name, session.value, { ...accountCookie.options, maxAge: session.maxAge });
  return response;
}

async function resendVerification(request: NextRequest) {
  const body = await readInput(request);
  const email = text(body?.email).toLowerCase();
  if (!isValidEmail(email)) return error("Enter a valid email address.");
  if (await limited(request, "account-resend-verification", email, 12, 4, 60 * 60 * 1000)) {
    return error("Too many requests. Please try again later.", 429);
  }
  const account = await getAccountByEmail(email);
  if (account && !account.emailVerifiedAt) {
    await sendVerification({ id: account.id, name: account.name, email: account.email });
  }
  return success("If an unverified Claudvia account exists for that address, a fresh verification email has been sent.");
}

async function forgotPassword(request: NextRequest) {
  const body = await readInput(request);
  const email = text(body?.email).toLowerCase();
  if (!isValidEmail(email)) return error("Enter a valid email address.");
  if (await limited(request, "account-password-reset", email, 15, 4, 60 * 60 * 1000)) {
    return error("Too many requests. Please try again later.", 429);
  }

  const account = await getAccountByEmail(email);
  if (account?.emailVerifiedAt) {
    const linkToken = createAccountLinkToken();
    const code = createAccountCode();
    const now = Date.now();
    await savePasswordResetChallenge({
      accountId: account.id,
      linkTokenHash: sha256(linkToken),
      codeHash: hashAccountCode("reset", account.id, code),
      expiresAt: now + accountExpiry.resetMs,
      createdAt: now,
    });
    try {
      await sendPasswordResetEmail({ name: account.name, email: account.email, linkToken, code });
    } catch (cause) {
      console.error("Claudvia password reset email failed:", cause);
    }
  }
  return success("If a verified Claudvia account exists for that address, password reset instructions have been sent.");
}

async function resetPassword(request: NextRequest) {
  const body = await readInput(request);
  if (!body) return error("Please submit a valid form.");
  const token = text(body.token);
  const email = text(body.email).toLowerCase();
  const code = text(body.code);
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 12 || password.length > 200) return error("Use a new password between 12 and 200 characters.");

  const identity = token ? token : email;
  if (!token && (!isValidEmail(email) || !/^\d{6}$/.test(code))) {
    return error("Enter your email address and the six-digit reset code.");
  }
  if (await limited(request, "account-password-change", identity, 15, 8, 15 * 60 * 1000)) {
    return error("Too many attempts. Please try again later.", 429);
  }

  const passwordHash = await hashAccountPassword(password);
  const account = token.length > 0
    ? await resetPasswordByLink(sha256(token), passwordHash, Date.now())
    : await resetPasswordByCode(email, code, passwordHash, Date.now());
  if (!account) return error("That reset link or code is invalid or has expired.", 400);

  try {
    await sendPasswordChangedEmail(account.name, account.email);
  } catch (cause) {
    console.error("Claudvia password change notice failed:", cause);
  }
  const response = success("Your password has been changed. Please sign in with your new password.");
  response.cookies.set(accountCookie.name, "", { ...accountCookie.options, maxAge: 0 });
  return response;
}

async function logout(request: NextRequest) {
  const token = request.cookies.get(accountCookie.name)?.value;
  if (token) {
    try {
      await revokeAccountSession(token);
    } catch (cause) {
      console.error("Claudvia account session could not be revoked:", cause);
    }
  }
  const response = success("You have been signed out.");
  response.cookies.set(accountCookie.name, "", { ...accountCookie.options, maxAge: 0 });
  return response;
}

async function preferences(request: NextRequest) {
  const account = await getCurrentAccount();
  if (!account) return error("Please sign in to manage your account preferences.", 401);
  const body = await readInput(request);
  if (typeof body?.securityEmailOptIn !== "boolean") return error("Choose whether to receive security updates.");
  await setSecurityEmailPreference(account.id, body.securityEmailOptIn);
  return success("Your email preference has been updated.", { securityEmailOptIn: body.securityEmailOptIn });
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { action } = await context.params;
  if (action !== "me") return error("Not found.", 404);
  try {
    const account = await getCurrentAccount();
    return NextResponse.json({ ok: true, authenticated: Boolean(account), account });
  } catch (cause) {
    console.error("Claudvia account session lookup failed:", cause);
    return error("Account services are temporarily unavailable.", 503);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { action } = await context.params;
  try {
    switch (action) {
      case "signup": return await signup(request);
      case "login": return await login(request);
      case "verify-link": return await verifyLink(request);
      case "verify-code": return await verifyCode(request);
      case "resend-verification": return await resendVerification(request);
      case "forgot-password": return await forgotPassword(request);
      case "reset-password": return await resetPassword(request);
      case "logout": return await logout(request);
      case "preferences": return await preferences(request);
      default: return error("Not found.", 404);
    }
  } catch (cause) {
    console.error(`Claudvia account action '${action}' failed:`, cause);
    return error("We could not complete that request. Please try again later.", 503);
  }
}
