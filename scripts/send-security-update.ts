import { loadEnvConfig } from "@next/env";
import { listSecurityEmailRecipients } from "../lib/account-auth";
import { sendSecurityUpdateEmail } from "../lib/account-email";

loadEnvConfig(process.cwd());

function argument(name: string): string {
  const prefix = `--${name}=`;
  return process.argv.find((item) => item.startsWith(prefix))?.slice(prefix.length).trim() || "";
}

async function main() {
  const subject = argument("subject");
  const message = argument("message");
  if (!subject || !message) {
    throw new Error('Usage: npm run send:security -- --subject="Security update" --message="Your security message"');
  }
  if (subject.length > 180 || message.length > 12000) {
    throw new Error("The subject is limited to 180 characters and the message to 12,000 characters.");
  }

  const recipients = await listSecurityEmailRecipients();
  if (!recipients.length) {
    console.log("No verified accounts have opted in to security updates. No messages were sent.");
    return;
  }

  let sent = 0;
  let failed = 0;
  for (const recipient of recipients) {
    try {
      await sendSecurityUpdateEmail({ ...recipient, subject, message });
      sent += 1;
    } catch (cause) {
      failed += 1;
      console.error(`Could not send a security update to ${recipient.email}:`, cause instanceof Error ? cause.message : String(cause));
    }
  }

  console.log(`Claudvia security email finished. Sent: ${sent}. Failed: ${failed}. Opted-in accounts: ${recipients.length}.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((cause) => {
  console.error(cause instanceof Error ? cause.message : "Security email could not be sent.");
  process.exitCode = 1;
});
