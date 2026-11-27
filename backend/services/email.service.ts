import { config } from "../config";
import { logger } from "../logger";

export interface OutboundEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  actionUrl?: string;
}

const testOutbox: OutboundEmail[] = [];

export const getTestEmailOutbox = (): OutboundEmail[] => [...testOutbox];
export const clearTestEmailOutbox = (): void => {
  testOutbox.length = 0;
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderEmailLayout = ({
  heading,
  greeting,
  body,
  ctaLabel,
  ctaUrl,
  footnote,
}: {
  heading: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footnote: string;
}): string => `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f7f4ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#fdfbf7;border:1px solid #e7e2d9;border-radius:10px;padding:32px;">
      <tr>
        <td>
          <div style="font-size:14px;font-weight:600;letter-spacing:-0.01em;color:#1c1917;margin-bottom:24px;">FlashLearn</div>
          <h1 style="font-size:20px;font-weight:600;margin:0 0 12px;color:#1c1917;">${escapeHtml(heading)}</h1>
          <p style="font-size:15px;line-height:1.6;margin:0 0 12px;color:#44403c;">${escapeHtml(greeting)}</p>
          <p style="font-size:15px;line-height:1.6;margin:0 0 24px;color:#44403c;">${escapeHtml(body)}</p>
          <p style="margin:0 0 24px;">
            <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#b9380c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:11px 20px;border-radius:8px;">
              ${escapeHtml(ctaLabel)}
            </a>
          </p>
          <p style="font-size:12px;line-height:1.5;margin:0 0 8px;color:#78716c;">
            Or copy this link into your browser:<br />
            <span style="word-break:break-all;color:#57534e;">${escapeHtml(ctaUrl)}</span>
          </p>
          <hr style="border:none;border-top:1px solid #e7e2d9;margin:24px 0 16px;" />
          <p style="font-size:12px;line-height:1.5;margin:0;color:#78716c;">${escapeHtml(footnote)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

export async function sendTransactionalEmail(
  email: OutboundEmail,
): Promise<void> {
  if (!config.email.resendApiKey) {
    if (config.isTest) {
      testOutbox.push(email);
      logger.debug(
        { to: email.to, subject: email.subject },
        "email_queued_test_outbox",
      );
      return;
    }

    if (config.isProd) {
      throw new Error(
        "Email service is not configured (RESEND_API_KEY missing)",
      );
    }

    logger.info(
      {
        to: email.to,
        subject: email.subject,
        actionUrl: email.actionUrl,
      },
      "email_dev_preview",
    );
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.email.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.email.from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Resend API error (${response.status}): ${body}`);
  }

  logger.info({ to: email.to, subject: email.subject }, "email_sent");
}

export async function sendVerificationEmail({
  to,
  name,
  token,
}: {
  to: string;
  name?: string | null;
  token: string;
}): Promise<void> {
  const verifyUrl = `${config.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const displayName = name?.trim() || "there";

  await sendTransactionalEmail({
    to,
    subject: "Verify your FlashLearn email",
    actionUrl: verifyUrl,
    html: renderEmailLayout({
      heading: "Verify your email address",
      greeting: `Hi ${displayName},`,
      body: "Confirm your email address to secure your FlashLearn account and enable password recovery.",
      ctaLabel: "Verify email",
      ctaUrl: verifyUrl,
      footnote:
        "This verification link expires in 24 hours. If you did not create a FlashLearn account, you can safely ignore this email.",
    }),
    text: `Hi ${displayName},\n\nVerify your FlashLearn email address by opening this link (expires in 24 hours):\n${verifyUrl}\n\nIf you did not create this account, you can ignore this message.`,
  });
}

export async function sendPasswordResetEmail({
  to,
  name,
  token,
}: {
  to: string;
  name?: string | null;
  token: string;
}): Promise<void> {
  const resetUrl = `${config.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const displayName = name?.trim() || "there";

  await sendTransactionalEmail({
    to,
    subject: "Reset your FlashLearn password",
    actionUrl: resetUrl,
    html: renderEmailLayout({
      heading: "Reset your password",
      greeting: `Hi ${displayName},`,
      body: "We received a request to reset the password for your FlashLearn account. Use the button below to choose a new password.",
      ctaLabel: "Reset password",
      ctaUrl: resetUrl,
      footnote:
        "This link expires in 1 hour and can only be used once. If you did not request a password reset, no action is needed.",
    }),
    text: `Hi ${displayName},\n\nReset your FlashLearn password using this link (expires in 1 hour):\n${resetUrl}\n\nIf you did not request a reset, you can ignore this email.`,
  });
}

export async function sendStudyReminderEmail({
  to,
  name,
  dueCount,
  streak,
  streakAtRisk,
}: {
  to: string;
  name?: string | null;
  dueCount: number;
  streak: number;
  streakAtRisk: boolean;
}): Promise<void> {
  const studyUrl = `${config.appUrl}/study/today`;
  const displayName = name?.trim() || "there";
  const subject = streakAtRisk
    ? `Keep your ${streak}-day FlashLearn streak alive`
    : `${dueCount} flashcard${dueCount === 1 ? "" : "s"} due today on FlashLearn`;

  const body =
    dueCount > 0
      ? `You have ${dueCount} due flashcard${dueCount === 1 ? "" : "s"} waiting in your spaced-repetition queue${streak > 0 ? ` and a ${streak}-day study streak` : ""}. A 5-minute review today keeps recall sharp.`
      : `You have a ${streak}-day study streak active. Open your library for a quick cram or practice session to keep today's streak unbroken.`;

  await sendTransactionalEmail({
    to,
    subject,
    actionUrl: studyUrl,
    html: renderEmailLayout({
      heading: "Your daily FlashLearn review is ready",
      greeting: `Hi ${displayName},`,
      body,
      ctaLabel: dueCount > 0 ? `Review ${dueCount} due` : "Open FlashLearn",
      ctaUrl: studyUrl,
      footnote:
        "You can adjust reminder hours or turn off daily reminders anytime in Settings.",
    }),
    text: `Hi ${displayName},\n\n${body}\n\nStart reviewing: ${studyUrl}\n\nManage reminder settings at ${config.appUrl}/settings`,
  });
}
