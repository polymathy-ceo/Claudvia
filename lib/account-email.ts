import { sendEmail } from "@/lib/email";
import { getBaseUrl } from "@/lib/security";

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function emailFrame(title: string, content: string): string {
  return `<div style="font-family:Arial,sans-serif;line-height:1.7;color:#181a1d;max-width:600px;margin:auto;padding:12px"><p style="letter-spacing:.2em;font-size:12px;font-weight:bold">CLAUDVIA</p><h1 style="font-size:25px;line-height:1.25">${escapeHtml(title)}</h1>${content}<hr style="border:0;border-top:1px solid #e5e5e5;margin:28px 0 16px"><p style="font-size:12px;color:#666">Built Beyond Limits.</p></div>`;
}

export async function sendVerificationEmail(input: {
  name: string;
  email: string;
  linkToken: string;
  code: string;
}): Promise<void> {
  const url = `${getBaseUrl()}/account/verify?token=${encodeURIComponent(input.linkToken)}`;
  const name = escapeHtml(input.name);
  const html = emailFrame("Verify your Claudvia account", `
    <p>Hey ${name},</p>
    <p>Welcome to Claudvia. Please verify your email address to finish setting up your account.</p>
    <p>You can choose either method:</p>
    <p><a href="${url}" style="display:inline-block;background:#181a1d;color:#fff;padding:12px 18px;text-decoration:none;font-weight:bold">Verify email address</a></p>
    <p>Or enter this six-digit verification code on the verification page:</p>
    <p style="font-size:28px;font-weight:bold;letter-spacing:.24em;padding:12px 16px;background:#f2f2f2;display:inline-block">${input.code}</p>
    <p style="font-size:13px;color:#666">Both methods expire in 30 minutes. If you did not create this account, you can ignore this email.</p>
  `);
  await sendEmail({
    to: input.email,
    subject: "Verify your Claudvia account",
    text: `Hey ${input.name},\n\nWelcome to Claudvia. Verify your email using either method below.\n\nVerification link: ${url}\n\nOr enter this six-digit code on the verification page: ${input.code}\n\nBoth methods expire in 30 minutes. If you did not create this account, ignore this email.\n\n— The Claudvia Team`,
    html,
  });
}

export async function sendPasswordResetEmail(input: {
  name: string;
  email: string;
  linkToken: string;
  code: string;
}): Promise<void> {
  const url = `${getBaseUrl()}/account/reset-password?token=${encodeURIComponent(input.linkToken)}`;
  const codeUrl = `${getBaseUrl()}/account/reset-password`;
  const html = emailFrame("Reset your Claudvia password", `
    <p>Hey ${escapeHtml(input.name)},</p>
    <p>We received a request to reset the password for your Claudvia account.</p>
    <p>You can choose either method:</p>
    <p><a href="${url}" style="display:inline-block;background:#181a1d;color:#fff;padding:12px 18px;text-decoration:none;font-weight:bold">Reset password</a></p>
    <p>Or <a href="${codeUrl}">open the code-entry page</a> and enter this six-digit reset code:</p>
    <p style="font-size:28px;font-weight:bold;letter-spacing:.24em;padding:12px 16px;background:#f2f2f2;display:inline-block">${input.code}</p>
    <p style="font-size:13px;color:#666">Both methods expire in 30 minutes. If you did not request a password reset, ignore this email. Your password will not change unless the link or code is used.</p>
  `);
  await sendEmail({
    to: input.email,
    subject: "Reset your Claudvia password",
    text: `Hey ${input.name},\n\nWe received a request to reset your Claudvia password. Choose either method below.\n\nReset link: ${url}\n\nCode-entry page: ${codeUrl}\nSix-digit reset code: ${input.code}\n\nBoth methods expire in 30 minutes. If you did not request this, ignore this email. Your password will not change unless the link or code is used.\n\n— The Claudvia Team`,
    html,
  });
}

export async function sendAccountVerifiedEmail(name: string, email: string): Promise<void> {
  await sendEmail({
    to: email,
    subject: "Your Claudvia account is verified",
    text: `Hey ${name},\n\nYour email address has been verified and your Claudvia account is ready to use. You can now sign in and manage your account at ${getBaseUrl()}/account.\n\n— The Claudvia Team`,
    html: emailFrame("Your account is ready", `<p>Hey ${escapeHtml(name)},</p><p>Your email address has been verified and your Claudvia account is ready to use.</p><p><a href="${getBaseUrl()}/account">Open your Claudvia account →</a></p>`),
  });
}

export async function sendPasswordChangedEmail(name: string, email: string): Promise<void> {
  await sendEmail({
    to: email,
    subject: "Your Claudvia password was changed",
    text: `Hey ${name},\n\nThe password for your Claudvia account was changed successfully. All previous login sessions have been signed out.\n\nIf you did not make this change, contact Claudvia immediately through ${getBaseUrl()}/contact.\n\n— The Claudvia Team`,
    html: emailFrame("Your password was changed", `<p>Hey ${escapeHtml(name)},</p><p>The password for your Claudvia account was changed successfully. All previous login sessions have been signed out.</p><p>If you did not make this change, <a href="${getBaseUrl()}/contact">contact Claudvia immediately</a>.</p>`),
  });
}

export async function sendSecurityUpdateEmail(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const accountUrl = `${getBaseUrl()}/account`;
  const safeMessage = escapeHtml(input.message).replace(/\r?\n/g, "<br>");
  await sendEmail({
    to: input.email,
    subject: input.subject,
    text: `Hey ${input.name},\n\n${input.message}\n\nYou are receiving this because you opted in to occasional Claudvia security updates. Manage your preference at ${accountUrl}.\n\n— The Claudvia Team`,
    html: emailFrame(input.subject, `<p>Hey ${escapeHtml(input.name)},</p><p>${safeMessage}</p><p style="font-size:12px;color:#666">You are receiving this because you opted in to occasional Claudvia security updates. <a href="${accountUrl}">Manage your email preference</a>.</p>`),
  });
}
