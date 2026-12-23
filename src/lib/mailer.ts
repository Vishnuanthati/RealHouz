import fs from 'node:fs';
import path from 'node:path';
import type { EmailNotificationMeta } from './seller-store';

export function buildBrandedRealHouzHtml(params: {
  title: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  callout?: string;
  footerUrlNote?: string;
}): string {
  const safeTitle = escapeHtml(params.title);
  const bodyHtml = params.paragraphs
    .map(
      (line) =>
        `<p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #4F4535;">${escapeHtml(line)}</p>`
    )
    .join('\n');
  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin: 8px 0 24px;">
          <tr>
            <td align="center" style="background-color: #926C15; border-radius: 8px;">
              <a href="${escapeHtml(params.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                ${escapeHtml(params.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : '';
  const calloutHtml = params.callout
    ? `<div style="margin: 0 0 20px; padding: 12px 16px; background-color: #F5EFE0; border-left: 3px solid #926C15; border-radius: 4px;">
        <p style="margin: 0; font-size: 13px; font-weight: 600; color: #1C1710;">
          ${escapeHtml(params.callout)}
        </p>
      </div>`
    : '';
  const urlNoteHtml =
    params.footerUrlNote && params.ctaUrl
      ? `<hr style="border: 0; border-top: 1px solid #E6DEC8; margin: 16px 0 14px;" />
         <p style="margin: 0 0 6px; font-size: 12px; color: #6B5E48;">${escapeHtml(params.footerUrlNote)}</p>
         <p style="margin: 0; font-size: 12px; word-break: break-all; color: #926C15;">${escapeHtml(params.ctaUrl)}</p>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FBF8F1; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, Helvetica, sans-serif; color: #1C1710;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FBF8F1; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; background-color: #FFFFFF; border: 1px solid #E6DEC8; border-radius: 14px; overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(90deg, #926C15, #DBB42C); height: 5px; line-height: 5px; font-size: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding: 26px 32px 18px; border-bottom: 1px solid #E6DEC8; background-color: #FFFFFF;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding-right: 12px; vertical-align: middle;">
                    <div style="width: 38px; height: 38px; border-radius: 10px; background-color: #926C15; color: #FFFFFF; font-weight: 800; font-size: 18px; line-height: 38px; text-align: center;">R</div>
                  </td>
                  <td style="vertical-align: middle;">
                    <div style="font-size: 21px; font-weight: 700; letter-spacing: -0.02em; color: #1C1710; line-height: 1.1;">
                      Real<span style="color: #926C15;">Houz</span>
                    </div>
                    <div style="margin-top: 3px; font-size: 11px; font-weight: 600; color: #5C4A26; letter-spacing: 0.02em;">
                      From finding land to building dreams
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px 32px 32px;">
              <h1 style="margin: 0 0 18px; font-size: 21px; font-weight: 700; color: #1C1710;">${safeTitle}</h1>
              ${bodyHtml}
              ${ctaHtml}
              ${calloutHtml}
              <p style="margin: 18px 0 0; font-size: 14px; line-height: 1.6; color: #1C1710;">
                Regards,<br />
                <strong>RealHouz Team</strong> · Support Team
              </p>
              ${urlNoteHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildApprovalEmail(sellerName: string) {
  const subject = 'Your Seller Registration Has Been Approved – RealHouz';
  const text = `Dear ${sellerName},

Congratulations! Your seller registration request has been successfully reviewed and approved.

You can now sign in to RealHouz using your registered email address and password and start listing your properties.

Welcome to RealHouz!

Regards,
RealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Seller Registration Approved',
    paragraphs: [
      `Dear ${sellerName},`,
      'Congratulations! Your seller registration request has been successfully reviewed and approved.',
      'You can now sign in to RealHouz using your registered email address and password and start listing your properties.',
      'Welcome to RealHouz!',
    ],
  });
  return { subject, text, html };
}

export function buildDeclinedEmail(sellerName: string, reason = 'Submitted verification documents or details could not be validated.') {
  const subject = 'Seller Registration Update – RealHouz';
  const text = `Dear ${sellerName},

Thank you for registering with RealHouz.

We regret to inform you that your seller registration request has not been approved following our review.

Reason: ${reason}

Please contact our support team if you require further assistance.

Regards,
RealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Seller Registration Update',
    paragraphs: [
      `Dear ${sellerName},`,
      'Thank you for registering with RealHouz.',
      'We regret to inform you that your seller registration request has not been approved following our review.',
      'Please contact our support team if you require further assistance.',
    ],
    callout: `Reason: ${reason}`,
  });
  return { subject, text, html };
}

export function buildAdditionalDocsEmail(sellerName: string, requestedItems: string) {
  const subject = 'Additional Documents Required for Seller Verification – RealHouz';
  const text = `Dear ${sellerName},

Thank you for registering as a seller on RealHouz.

During our verification review, we noted the following corrections or additional documents required to complete your approval:

${requestedItems}

Please sign in or contact our verification desk to resubmit the requested documents.

Regards,
RealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Additional Information Required',
    paragraphs: [
      `Dear ${sellerName},`,
      'Thank you for registering as a seller on RealHouz.',
      'During our verification review, we noted the following corrections or additional documents required to complete your approval:',
    ],
    callout: requestedItems,
  });
  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPasswordResetEmail(
  resetUrl: string,
  _deprecatedRecipientName?: string
) {
  // Support backwards-compatible argument order if a test passes (name, url) where first isn't URL
  const actualUrl =
    /^https?:\/\//i.test(resetUrl) || resetUrl.startsWith('/')
      ? resetUrl
      : _deprecatedRecipientName || resetUrl;
  const safeUrl = escapeHtml(actualUrl);

  return {
    subject: 'Reset Your Password',
    text: `Hello,

We received a request to reset your account password.

Click the button below to create a new password securely.

Reset My Password: ${actualUrl}

This link will expire in 15 minutes and can only be used once.

If you did not request a password reset, please ignore this email.

Thank you,
Support Team`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Password</title>
</head>
<body style="margin: 0; padding: 0; background-color: #EAF4F2; font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #152423;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #EAF4F2; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #CFE3E0; border-radius: 12px; overflow: hidden;">
          <tr>
            <td style="background-color: #2B010B; height: 5px; line-height: 5px; font-size: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding: 28px 32px 20px; border-bottom: 1px solid #EAF4F2;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding-right: 12px; vertical-align: middle;">
                    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <rect width="36" height="36" rx="8" fill="#EAF4F2" stroke="#CFE3E0"/>
                      <path d="M9 27V15L18 9L27 15V27H21V20H15V27H9Z" fill="#0E8C84"/>
                      <path d="M18 9L27 15V27H22V18L18 15.3V9Z" fill="#2B010B" fill-opacity="0.22"/>
                    </svg>
                  </td>
                  <td style="vertical-align: middle;">
                    <div style="font-size: 21px; font-weight: 700; letter-spacing: -0.02em; color: #152423; line-height: 1.1;">
                      Real<span style="color: #0E8C84;">Houz</span>
                    </div>
                    <div style="margin-top: 3px; font-size: 11px; font-weight: 600; color: #2B010B; letter-spacing: 0.02em;">
                      From finding land to building dreams
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px 32px 32px;">
              <h1 style="margin: 0 0 18px; font-size: 22px; font-weight: 700; color: #152423;">Reset Your Password</h1>
              <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #152423;">Hello,</p>
              <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #384F4D;">
                We received a request to reset your account password.
              </p>
              <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #384F4D;">
                Click the button below to create a new password securely.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 24px;">
                <tr>
                  <td align="center" style="background-color: #0E8C84; border-radius: 8px;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                      Reset My Password
                    </a>
                  </td>
                </tr>
              </table>
              <div style="margin: 0 0 20px; padding: 12px 16px; background-color: #EAF4F2; border-left: 3px solid #0E8C84; border-radius: 4px;">
                <p style="margin: 0; font-size: 13px; font-weight: 600; color: #2B010B;">
                  This link will expire in 15 minutes and can only be used once.
                </p>
              </div>
              <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #48605E;">
                If you did not request a password reset, please ignore this email.
              </p>
              <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #152423;">
                Thank you,<br />
                <strong>Support Team</strong>
              </p>
              <hr style="border: 0; border-top: 1px solid #CFE3E0; margin: 0 0 14px;" />
              <p style="margin: 0 0 6px; font-size: 12px; color: #48605E;">
                If the button does not open, copy and paste this secure link into your browser:
              </p>
              <p style="margin: 0; font-size: 12px; word-break: break-all; color: #0E8C84;">
                ${safeUrl}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
  };
}

function appendLocalOutbox(entry: Record<string, unknown>) {
  const dataDir = path.join(process.cwd(), '.data');
  const outboxFile = path.join(dataDir, 'email-outbox.json');
  fs.mkdirSync(dataDir, { recursive: true });
  let list: unknown[] = [];
  if (fs.existsSync(outboxFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(outboxFile, 'utf8'));
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  list.unshift(entry);
  fs.writeFileSync(outboxFile, JSON.stringify(list.slice(0, 200), null, 2), 'utf8');
}

export function isCustomMailerConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() ||
    process.env.SMTP_URL?.trim() ||
    (process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim())
  );
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ status: 'sent' | 'failed' | 'unconfigured'; provider: string; messageId?: string; error?: string }> {
  const fromAddress = (
    process.env.EMAIL_FROM ||
    process.env.SMTP_FROM ||
    'RealHouz Support <no-reply@realhouz.in>'
  ).trim();

  // 1. Try Resend HTTPS API if configured
  if (process.env.RESEND_API_KEY?.trim()) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          ...(params.html ? { html: params.html } : {}),
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Resend HTTP ${res.status}: ${body.slice(0, 180)}`);
      }
      const responseBody = await res.text();
      let messageId: string | undefined;
      if (responseBody) {
        try {
          messageId = (JSON.parse(responseBody) as { id?: string }).id;
        } catch {
          // A successful delivery does not depend on optional provider metadata.
        }
      }
      return { status: 'sent', provider: 'resend', messageId };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend delivery failed',
      };
    }
  }

  // 2. Try SMTP via nodemailer if configured
  if (
    process.env.SMTP_URL?.trim() ||
    (process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim())
  ) {
    try {
      const nodemailer = await import('nodemailer');
      const port = Number(process.env.SMTP_PORT || 587);
      const secure =
        process.env.SMTP_SECURE === 'true'
          ? true
          : process.env.SMTP_SECURE === 'false'
            ? false
            : port === 465;
      const transporter = process.env.SMTP_URL?.trim()
        ? nodemailer.createTransport(process.env.SMTP_URL.trim())
        : nodemailer.createTransport({
            host: process.env.SMTP_HOST!.trim(),
            port,
            secure,
            auth: {
              user: process.env.SMTP_USER!.trim(),
              pass: process.env.SMTP_PASS!.trim(),
            },
          });

      const info = await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        subject: params.subject,
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
      });

      return { status: 'sent', provider: 'smtp', messageId: info?.messageId };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP delivery failed',
      };
    }
  }

  return { status: 'unconfigured', provider: 'none' };
}

export async function sendAuthConfirmationEmail(params: {
  to: string;
  name?: string;
  confirmUrl: string;
}) {
  const greeting = params.name ? `Hi ${params.name},` : 'Hi,';
  const subject = 'Confirm your RealHouz account';
  const text = `${greeting}

Thank you for creating a RealHouz account. Please confirm your email address by opening the link below:

${params.confirmUrl}

If you did not create this account, you can safely ignore this email.

Regards,
RealHouz Team`;

  const html = `<p>${greeting}</p>
<p>Thank you for creating a RealHouz account. Please confirm your email address by clicking the link below:</p>
<p><a href="${params.confirmUrl}">Confirm your email address</a></p>
<p>If the button does not work, copy and paste this link into your browser:</p>
<p>${params.confirmUrl}</p>
<p>If you did not create this account, you can safely ignore this email.</p>`;

  return sendTransactionalEmail({ to: params.to, subject, text, html });
}

async function deliverEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  outboxMeta?: Record<string, unknown>;
}): Promise<EmailNotificationMeta> {
  const sentAt = new Date().toISOString();
  const delivery = await sendTransactionalEmail({
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  if (delivery.status === 'sent' || delivery.status === 'failed') {
    return {
      status: delivery.status,
      provider: delivery.provider,
      subject: params.subject,
      sentAt,
      ...(delivery.error ? { error: delivery.error } : {}),
    };
  }

  appendLocalOutbox({
    to: params.to,
    subject: params.subject,
    text: params.text,
    ...(params.outboxMeta ?? {}),
    sentAt,
  });

  return {
    status: 'logged-local-outbox',
    provider: 'local-outbox',
    subject: params.subject,
    sentAt,
  };
}

export async function sendSellerDecisionEmail(params: {
  to: string;
  sellerName: string;
  decision: 'Accepted' | 'Declined' | 'Additional Documents Required';
  reason?: string;
}): Promise<EmailNotificationMeta> {
  const email =
    params.decision === 'Accepted'
      ? buildApprovalEmail(params.sellerName)
      : params.decision === 'Additional Documents Required'
        ? buildAdditionalDocsEmail(
            params.sellerName,
            params.reason || 'Please re-upload legible identity and encumbrance documents.'
          )
        : buildDeclinedEmail(params.sellerName, params.reason);

  return deliverEmail({
    to: params.to,
    subject: email.subject,
    text: email.text,
    html: email.html,
    outboxMeta: { decision: params.decision, reason: params.reason },
  });
}

export async function sendAdminPlatformEmail(params: {
  to: string;
  subject: string;
  title: string;
  paragraphs: string[];
  callout?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  meta?: Record<string, unknown>;
}): Promise<EmailNotificationMeta> {
  const text = `${params.paragraphs.join('\n\n')}${params.callout ? `\n\n${params.callout}` : ''}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: params.title,
    paragraphs: params.paragraphs,
    callout: params.callout,
    ctaLabel: params.ctaLabel,
    ctaUrl: params.ctaUrl,
  });
  return deliverEmail({
    to: params.to,
    subject: params.subject,
    text,
    html,
    outboxMeta: params.meta,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
  recipientName?: string;
}): Promise<EmailNotificationMeta> {
  const email = buildPasswordResetEmail(params.resetUrl);
  const sentAt = new Date().toISOString();
  const delivery = await sendTransactionalEmail({
    to: params.to,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });

  if (delivery.status === 'sent') {
    return {
      status: 'sent',
      provider: delivery.provider,
      subject: email.subject,
      sentAt,
    };
  }

  return {
    status: 'failed',
    provider: delivery.provider,
    subject: email.subject,
    sentAt,
    error:
      delivery.error ||
      'Real-time email delivery service is not configured. Configure RESEND_API_KEY or SMTP credentials in environment variables.',
  };
}

// ---------------- BUILDCONNECT PROFESSIONAL EMAILS ----------------

export async function sendProfessionalAcknowledgementEmail(params: {
  to: string;
  professionalName: string;
  categoryLabel: string;
  registrationId: string;
}): Promise<EmailNotificationMeta> {
  const subject = 'Professional Registration Received – RealHouz';
  const paragraphs = [
    `Dear ${params.professionalName},`,
    `Thank you for registering with RealHouz under the ${params.categoryLabel} category.`,
    'Your registration request has been received successfully and is currently awaiting admin verification.',
    'You will receive an email once your registration has been reviewed.',
  ];
  const text = `${paragraphs.join('\n\n')}\n\nRegistration ID: ${params.registrationId}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Professional Registration Received',
    paragraphs,
    callout: `Registration ID: ${params.registrationId} · Status: Pending Verification`,
  });
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'professional_acknowledgement', registrationId: params.registrationId },
  });
}

export function buildProfessionalApprovalEmailContent(params: {
  professionalName: string;
  categoryLabel: string;
  specialization: string;
  registrationId?: string;
}) {
  const subject = 'Professional Registration Approved – RealHouz';
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const paragraphs = [
    `Dear ${params.professionalName},`,
    'Congratulations! Your registration request has been successfully verified and approved by the RealHouz administrator.',
    'Your account is now active. You can sign in to the RealHouz Professional Dashboard using your registered email address and your existing password (select Others → Professional).',
    `Next Steps: Complete your service availability, review quotation requests, and manage your BuildConnect profile under ${params.categoryLabel} (${params.specialization}).`,
    'Welcome to the RealHouz professional network!',
  ];
  const text = `${paragraphs.join('\n\n')}${params.registrationId ? `\n\nRegistration ID: ${params.registrationId}` : ''}\nDashboard: ${siteUrl}/professional-dashboard\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Professional Registration Approved',
    paragraphs,
    ctaLabel: 'Open Professional Dashboard',
    ctaUrl: `${siteUrl}/professional-dashboard`,
    callout: `Active on BuildConnect · ${params.categoryLabel} (${params.specialization})${params.registrationId ? ` · ${params.registrationId}` : ''}`,
  });
  return { subject, text, html };
}

export async function sendProfessionalApprovalEmail(params: {
  to: string;
  professionalName: string;
  categoryLabel: string;
  specialization: string;
  registrationId?: string;
}): Promise<EmailNotificationMeta> {
  const { subject, text, html } = buildProfessionalApprovalEmailContent(params);
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'professional_approved' },
  });
}

export function buildProfessionalRejectionEmailContent(params: {
  professionalName: string;
  reason: string;
  registrationId?: string;
}) {
  const subject = 'Professional Registration Update – RealHouz';
  const paragraphs = [
    `Dear ${params.professionalName},`,
    'Thank you for your interest in joining the RealHouz BuildConnect professional network.',
    'After reviewing your submitted details and verification documents, we regret to inform you that your professional registration request has not been approved at this time.',
    'If you believe this decision was made in error or would like further clarification, please contact our verification support team.',
  ];
  const text = `${paragraphs[0]}\n\n${paragraphs[1]}\n\n${paragraphs[2]}\n\nReason: ${params.reason}${params.registrationId ? `\nRegistration ID: ${params.registrationId}` : ''}\n\n${paragraphs[3]}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Professional Registration Update',
    paragraphs,
    callout: `${params.registrationId ? `Registration ID: ${params.registrationId} · ` : ''}Reason: ${params.reason}`,
  });
  return { subject, text, html };
}

export async function sendProfessionalRejectionEmail(params: {
  to: string;
  professionalName: string;
  reason: string;
  registrationId?: string;
}): Promise<EmailNotificationMeta> {
  const { subject, text, html } = buildProfessionalRejectionEmailContent(params);
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'professional_rejected', reason: params.reason },
  });
}

export function buildProfessionalAdditionalDocsEmailContent(params: {
  professionalName: string;
  requiredInfo: string;
  registrationId?: string;
  documentsRequired?: string[];
  reason?: string;
  instructions?: string;
  deadline?: string;
}) {
  const subject = 'Additional Documents Required for Verification – RealHouz';
  const docsList = params.documentsRequired?.length
    ? `Documents Required: ${params.documentsRequired.join(', ')}`
    : undefined;
  const paragraphs = [
    `Dear ${params.professionalName},`,
    'We are currently reviewing your RealHouz BuildConnect professional registration request.',
    'To complete your verification, please submit the following additional documents:',
    ...(docsList ? [docsList] : []),
    ...(params.reason ? [`Reason: ${params.reason}`] : []),
    ...(params.instructions ? [`Instructions: ${params.instructions}`] : []),
    ...(!docsList && !params.reason ? [params.requiredInfo] : []),
    ...(params.deadline ? [`Please submit the requested documents by: ${params.deadline}.`] : []),
    'You will be notified once the verification review is completed.',
  ];
  const text = `${paragraphs.join('\n\n')}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Additional Documents Required',
    paragraphs,
    callout: params.registrationId
      ? `Registration ID: ${params.registrationId} · ${docsList || params.requiredInfo}${params.deadline ? ` · Deadline: ${params.deadline}` : ''}`
      : `${docsList || params.requiredInfo}`,
  });
  return { subject, text, html };
}

export async function sendProfessionalAdditionalDocsEmail(params: {
  to: string;
  professionalName: string;
  requiredInfo: string;
  registrationId?: string;
}): Promise<EmailNotificationMeta> {
  const { subject, text, html } = buildProfessionalAdditionalDocsEmailContent(params);
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'professional_additional_docs', requiredInfo: params.requiredInfo },
  });
}

export function buildProfessionalCorrectionsEmailContent(params: {
  professionalName: string;
  registrationId?: string;
  correctionCategory?: string;
  fieldsRequiringCorrection?: string[];
  reason: string;
  instructions?: string;
  deadline?: string;
}) {
  const subject = 'Corrections Required for Your Registration – RealHouz';
  const fieldsText = params.fieldsRequiringCorrection?.length
    ? `Fields Requiring Correction: ${params.fieldsRequiringCorrection.join(', ')}`
    : undefined;
  const paragraphs = [
    `Dear ${params.professionalName},`,
    'During our review of your RealHouz BuildConnect registration, we identified details that need correction before approval.',
    ...(params.correctionCategory ? [`Correction Category: ${params.correctionCategory}`] : []),
    ...(fieldsText ? [fieldsText] : []),
    `Reason for Correction: ${params.reason}`,
    ...(params.instructions ? [`Instructions: ${params.instructions}`] : []),
    ...(params.deadline ? [`Please complete these corrections by: ${params.deadline}.`] : []),
    'Once updated, our verification team will continue reviewing your application.',
  ];
  const text = `${paragraphs.join('\n\n')}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'Registration Corrections Required',
    paragraphs,
    callout: `${params.registrationId ? `Registration ID: ${params.registrationId} · ` : ''}${params.correctionCategory || 'Application Corrections'}${params.deadline ? ` · Deadline: ${params.deadline}` : ''}`,
  });
  return { subject, text, html };
}

export async function sendQuotationRequestEmail(params: {
  to: string;
  professionalName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  location: string;
  budget: string;
  timeline: string;
  requirements: string;
  quotationId: string;
}): Promise<EmailNotificationMeta> {
  const subject = `New Quotation Request (${params.quotationId}) – RealHouz BuildConnect`;
  const paragraphs = [
    `Dear ${params.professionalName},`,
    `You have received a new quotation request from ${params.customerName} via RealHouz BuildConnect.`,
    `Location: ${params.location} | Budget: ${params.budget} | Timeline: ${params.timeline}`,
    `Requirements: ${params.requirements}`,
    `Customer Contact: ${params.customerPhone} (${params.customerEmail})`,
    'Sign in to your RealHouz Professional Dashboard to review and submit your quotation.',
  ];
  const text = `${paragraphs.join('\n\n')}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'New BuildConnect Quotation Request',
    paragraphs,
    callout: `Quotation ID: ${params.quotationId} · Status: Pending`,
  });
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'quotation_request', quotationId: params.quotationId },
  });
}

export async function sendQuotationResponseEmail(params: {
  to: string;
  customerName: string;
  professionalName: string;
  quotationId: string;
  status: string;
  quotedAmount?: string;
  details?: string;
}): Promise<EmailNotificationMeta> {
  const subject = `Quotation Update (${params.quotationId}) – RealHouz BuildConnect`;
  const paragraphs = [
    `Dear ${params.customerName},`,
    `${params.professionalName} has updated your BuildConnect quotation request (${params.quotationId}) to: ${params.status}.`,
    ...(params.quotedAmount ? [`Quoted Amount: ${params.quotedAmount}`] : []),
    ...(params.details ? [`Details: ${params.details}`] : []),
  ];
  const text = `${paragraphs.join('\n\n')}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'BuildConnect Quotation Update',
    paragraphs,
    callout: `Quotation ID: ${params.quotationId} · Status: ${params.status}`,
  });
  return deliverEmail({
    to: params.to,
    subject,
    text,
    html,
    outboxMeta: { type: 'quotation_response', quotationId: params.quotationId },
  });
}
