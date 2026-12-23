import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sendTransactionalEmail } from './mailer';
import type { EmailNotificationMeta } from './seller-store';

export type EmailDeliveryStatus =
  | 'Pending'
  | 'Accepted by provider'
  | 'Failed'
  | 'Retry Scheduled';

export interface EmailDeliveryLogRecord {
  id: string;
  recipientEmail: string;
  subject: string;
  template: string;
  relatedProfessionalId?: string;
  relatedRegistrationId?: string;
  relatedAdminAction?: string;
  status: EmailDeliveryStatus;
  provider: string;
  providerMessageId?: string;
  errorDetails?: string;
  idempotencyKey?: string;
  sentAt?: string;
  lastAttemptAt: string;
  retryCount: number;
  createdAt: string;
  /** Stored only for safe retries; never includes credentials or passwords */
  payload?: {
    text: string;
    html?: string;
  };
}

const LOG_FILE = path.join(process.cwd(), '.data', 'email-delivery-logs.json');

function readLogs(): EmailDeliveryLogRecord[] {
  if (!fs.existsSync(LOG_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLogs(logs: EmailDeliveryLogRecord[]) {
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs.slice(0, 500), null, 2), 'utf8');
}

export function listEmailDeliveryLogs(filter?: {
  professionalId?: string;
  status?: EmailDeliveryStatus;
}): Omit<EmailDeliveryLogRecord, 'payload'>[] {
  let list = readLogs();
  if (filter?.professionalId) {
    list = list.filter((l) => l.relatedProfessionalId === filter.professionalId);
  }
  if (filter?.status) {
    list = list.filter((l) => l.status === filter.status);
  }
  return list.map(({ payload: _omit, ...rest }) => rest);
}

export function findRecentDuplicateEmail(
  idempotencyKey: string,
  windowMs = 60_000
): EmailDeliveryLogRecord | null {
  if (!idempotencyKey) return null;
  const now = Date.now();
  const logs = readLogs();
  return (
    logs.find(
      (l) =>
        l.idempotencyKey === idempotencyKey &&
        (l.status === 'Accepted by provider' || l.status === 'Pending') &&
        now - new Date(l.createdAt).getTime() < windowMs
    ) ?? null
  );
}

function isTransientError(error?: string): boolean {
  if (!error) return false;
  return /ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|timeout|421|450|451|454|temporar/i.test(
    error
  );
}

function toMeta(log: EmailDeliveryLogRecord): EmailNotificationMeta {
  return {
    status:
      log.status === 'Accepted by provider'
        ? 'sent'
        : log.provider === 'local-outbox'
          ? 'logged-local-outbox'
          : 'failed',
    provider: log.provider,
    subject: log.subject,
    sentAt: log.sentAt || log.lastAttemptAt,
    error: log.errorDetails,
    messageId: log.providerMessageId,
    deliveryState: log.status,
    retryCount: log.retryCount,
    logId: log.id,
  };
}

export async function sendAndLogEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  template: string;
  relatedProfessionalId?: string;
  relatedRegistrationId?: string;
  relatedAdminAction?: string;
  idempotencyKey?: string;
}): Promise<{
  log: Omit<EmailDeliveryLogRecord, 'payload'>;
  meta: EmailNotificationMeta;
  deduplicated?: boolean;
}> {
  const recipientEmail = params.to.trim();
  if (params.idempotencyKey) {
    const dup = findRecentDuplicateEmail(params.idempotencyKey);
    if (dup) {
      const { payload: _omit, ...clean } = dup;
      return { log: clean, meta: toMeta(dup), deduplicated: true };
    }
  }

  const now = new Date().toISOString();
  const logId = `EML-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const entry: EmailDeliveryLogRecord = {
    id: logId,
    recipientEmail,
    subject: params.subject,
    template: params.template,
    relatedProfessionalId: params.relatedProfessionalId,
    relatedRegistrationId: params.relatedRegistrationId,
    relatedAdminAction: params.relatedAdminAction,
    status: 'Pending',
    provider: 'pending',
    idempotencyKey: params.idempotencyKey,
    lastAttemptAt: now,
    retryCount: 0,
    createdAt: now,
    payload: {
      text: params.text,
      html: params.html,
    },
  };

  const logs = readLogs();
  logs.unshift(entry);
  writeLogs(logs);

  let delivery = await sendTransactionalEmail({
    to: recipientEmail,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  // Safe automatic retry once on transient provider/network failure
  if (delivery.status === 'failed' && isTransientError(delivery.error)) {
    entry.status = 'Retry Scheduled';
    entry.retryCount = 1;
    entry.errorDetails = delivery.error;
    entry.lastAttemptAt = new Date().toISOString();
    writeLogs(logs);

    await new Promise((r) => setTimeout(r, 350));
    delivery = await sendTransactionalEmail({
      to: recipientEmail,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
  }

  const finishedAt = new Date().toISOString();
  entry.provider = delivery.provider;
  entry.lastAttemptAt = finishedAt;

  if (delivery.status === 'sent') {
    entry.status = 'Accepted by provider';
    entry.providerMessageId = delivery.messageId;
    entry.sentAt = finishedAt;
    entry.errorDetails = undefined;
  } else if (delivery.status === 'unconfigured') {
    entry.status = 'Failed';
    entry.provider = 'none';
    entry.errorDetails =
      'No transactional email provider configured. Set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY in environment variables.';
  } else {
    entry.status = 'Failed';
    entry.errorDetails = delivery.error || 'Email provider rejected the message.';
  }

  const currentLogs = readLogs();
  const idx = currentLogs.findIndex((l) => l.id === entry.id);
  if (idx >= 0) {
    currentLogs[idx] = entry;
  } else {
    currentLogs.unshift(entry);
  }
  writeLogs(currentLogs);

  const { payload: _omit, ...clean } = entry;
  return { log: clean, meta: toMeta(entry) };
}

export async function retryEmailDelivery(logId: string): Promise<{
  log: Omit<EmailDeliveryLogRecord, 'payload'>;
  meta: EmailNotificationMeta;
} | null> {
  const logs = readLogs();
  const idx = logs.findIndex((l) => l.id === logId);
  if (idx < 0) return null;

  const entry = logs[idx];
  if (!entry.payload?.text) {
    entry.status = 'Failed';
    entry.errorDetails = 'Email content payload is unavailable for retry.';
    entry.lastAttemptAt = new Date().toISOString();
    writeLogs(logs);
    const { payload: _omit, ...clean } = entry;
    return { log: clean, meta: toMeta(entry) };
  }

  entry.retryCount = (entry.retryCount || 0) + 1;
  entry.status = 'Pending';
  entry.lastAttemptAt = new Date().toISOString();
  writeLogs(logs);

  const delivery = await sendTransactionalEmail({
    to: entry.recipientEmail,
    subject: entry.subject,
    text: entry.payload.text,
    html: entry.payload.html,
  });

  const finishedAt = new Date().toISOString();
  entry.provider = delivery.provider;
  entry.lastAttemptAt = finishedAt;

  if (delivery.status === 'sent') {
    entry.status = 'Accepted by provider';
    entry.providerMessageId = delivery.messageId;
    entry.sentAt = finishedAt;
    entry.errorDetails = undefined;
  } else if (delivery.status === 'unconfigured') {
    entry.status = 'Failed';
    entry.provider = 'none';
    entry.errorDetails =
      'No transactional email provider configured. Set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY in environment variables.';
  } else {
    entry.status = 'Failed';
    entry.errorDetails = delivery.error || 'Email provider rejected the retry attempt.';
  }

  logs[idx] = entry;
  writeLogs(logs);

  const { payload: _omit, ...clean } = entry;
  return { log: clean, meta: toMeta(entry) };
}
