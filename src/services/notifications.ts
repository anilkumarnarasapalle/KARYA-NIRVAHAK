import nodemailer from 'nodemailer';
import { getDb } from '@/database/db';
import { generateId } from '@/utils/format';

export interface NotificationDispatchInput {
  userId: string;
  title: string;
  message: string;
  type?: string;
  link?: string | null;
  orderId?: string | null;
}

export interface DeliveryRecord {
  id: string;
  channel: 'email' | 'sms';
  recipient: string;
  subject: string | null;
  body: string;
  provider: string;
  status: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (phone.startsWith('+')) return phone;
  return digits ? `+${digits}` : '';
}

function isRealEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return (
    clean.includes('@') &&
    !clean.endsWith('@phone.karyanirvahak.in') &&
    !clean.endsWith('@phone.eventkart.in')
  );
}

/**
 * Sends an email via configured SMTP / Gmail transporter, or queues a local preview log when SMTP credentials are absent.
 */
export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ provider: string; status: string; messageId: string | null; error: string | null }> {
  const smtpUser = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const rawPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '';
  const smtpHost = (process.env.SMTP_HOST || (smtpUser ? 'smtp.gmail.com' : '')).trim();
  const smtpPass = smtpHost.includes('gmail') ? rawPass.replace(/\s+/g, '') : rawPass.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const rawFrom = process.env.SMTP_FROM || '';
  const fromAddr =
    smtpUser && (!rawFrom || (smtpHost.includes('gmail') && rawFrom.includes('@karyanirvahak.in')))
      ? `"Karya Nirvahak" <${smtpUser}>`
      : rawFrom || `"Karya Nirvahak" <${smtpUser || 'noreply@karyanirvahak.in'}>`;

  const resendKey = process.env.RESEND_API_KEY || '';
  if (resendKey && (!smtpUser || !smtpPass)) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: rawFrom || 'Karya Nirvahak <onboarding@resend.dev>',
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html || `<div style="font-family:sans-serif;line-height:1.5"><h3>${params.subject}</h3><p>${params.text}</p></div>`,
        }),
      });
      const d = (await res.json()) as { id?: string; message?: string };
      if (!res.ok) {
        return {
          provider: 'resend',
          status: 'failed',
          messageId: null,
          error: d.message || `Resend HTTP ${res.status}`,
        };
      }
      return { provider: 'resend', status: 'sent', messageId: d.id || null, error: null };
    } catch (err) {
      return {
        provider: 'resend',
        status: 'failed',
        messageId: null,
        error: err instanceof Error ? err.message : 'Resend request failed',
      };
    }
  }

  if (!smtpHost || !smtpUser || !smtpPass) {
    return {
      provider: 'smtp-outbox-log',
      status: 'queued_preview',
      messageId: `mail_prev_${Date.now()}`,
      error: null,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    const info = await transporter.sendMail({
      from: fromAddr,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html || `<div style="font-family:sans-serif;line-height:1.5"><h3>${params.subject}</h3><p>${params.text}</p><p style="color:#64748b;font-size:12px">Karya Nirvahak Event Rentals Marketplace</p></div>`,
    });
    return {
      provider: `smtp:${smtpHost}`,
      status: 'sent',
      messageId: info.messageId || null,
      error: null,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
    const friendly =
      smtpHost.includes('gmail') && (rawMsg.includes('535') || rawMsg.includes('Username and Password'))
        ? 'Gmail rejected SMTP_USER / SMTP_PASS (535). Use a 16-character Google App Password generated under 2-Step Verification → App Passwords.'
        : rawMsg;
    return {
      provider: `smtp:${smtpHost}`,
      status: 'failed',
      messageId: null,
      error: friendly,
    };
  }
}

/**
 * Sends an SMS via Twilio or Fast2SMS when configured in environment variables, or records a local SMS preview log.
 */
export async function sendSmsNotification(params: {
  to: string;
  message: string;
}): Promise<{ provider: string; status: string; messageId: string | null; error: string | null }> {
  const e164 = normalizePhone(params.to);
  if (!e164) {
    return {
      provider: 'sms-validator',
      status: 'skipped_no_phone',
      messageId: null,
      error: 'No valid phone number registered',
    };
  }

  const twSid = process.env.TWILIO_ACCOUNT_SID || '';
  const twToken = process.env.TWILIO_AUTH_TOKEN || '';
  const twFrom = process.env.TWILIO_FROM || '';

  if (twSid && twToken && twFrom) {
    try {
      const authHeader = Buffer.from(`${twSid}:${twToken}`).toString('base64');
      const form = new URLSearchParams({ To: e164, From: twFrom, Body: params.message });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twSid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const d = (await res.json()) as { sid?: string; message?: string };
      if (!res.ok) {
        return {
          provider: 'twilio',
          status: 'failed',
          messageId: null,
          error: d.message || `Twilio HTTP ${res.status}`,
        };
      }
      return {
        provider: 'twilio',
        status: 'sent',
        messageId: d.sid || null,
        error: null,
      };
    } catch (err) {
      return {
        provider: 'twilio',
        status: 'failed',
        messageId: null,
        error: err instanceof Error ? err.message : 'Twilio request failed',
      };
    }
  }

  const fast2SmsKey = (process.env.FAST2SMS_API_KEY || '').trim();
  if (fast2SmsKey) {
    try {
      const digits10 = e164.replace(/^\+91/, '').replace(/\D/g, '').slice(-10);
      const route = (process.env.FAST2SMS_ROUTE || 'q').trim().toLowerCase();
      const otpMatch = params.message.match(/\b\d{6}\b/);
      const payload: Record<string, unknown> =
        route === 'otp' && otpMatch
          ? { route: 'otp', variables_values: otpMatch[0], numbers: digits10 }
          : { route, message: params.message.slice(0, 160), numbers: digits10 };

      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const d = (await res.json()) as {
        return?: boolean;
        request_id?: string;
        message?: string | string[];
      };
      if (!res.ok || d.return === false) {
        return {
          provider: 'fast2sms',
          status: 'failed',
          messageId: null,
          error: Array.isArray(d.message) ? d.message.join(', ') : d.message || `Fast2SMS HTTP ${res.status}`,
        };
      }
      return {
        provider: 'fast2sms',
        status: 'sent',
        messageId: d.request_id || null,
        error: null,
      };
    } catch (err) {
      return {
        provider: 'fast2sms',
        status: 'failed',
        messageId: null,
        error: err instanceof Error ? err.message : 'Fast2SMS request failed',
      };
    }
  }

  return {
    provider: 'sms-outbox-log',
    status: 'queued_preview',
    messageId: `sms_prev_${Date.now()}`,
    error: null,
  };
}

/**
 * Creates an in-app notification and dispatches Email + SMS alerts using the user's registered contact details.
 */
export async function dispatchUserNotification(input: NotificationDispatchInput): Promise<{
  notificationId: string;
  emailDelivery?: DeliveryRecord;
  smsDelivery?: DeliveryRecord;
}> {
  const db = getDb();
  const notifId = generateId('not');

  db.prepare(
    `INSERT INTO notifications (id, user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(notifId, input.userId, input.title, input.message, input.type || 'order', input.link || null);

  const userRow = db
    .prepare(
      `SELECT id, name, email, phone, email_notifications, sms_notifications
       FROM users WHERE id = ?`
    )
    .get(input.userId) as
    | {
        id: string;
        name: string;
        email: string;
        phone: string;
        email_notifications?: number;
        sms_notifications?: number;
      }
    | undefined;

  if (!userRow) return { notificationId: notifId };

  const insertDelivery = db.prepare(
    `INSERT INTO notification_deliveries (
      id, user_id, order_id, channel, recipient, subject, body, provider, status, provider_message_id, error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let emailDelivery: DeliveryRecord | undefined;
  let smsDelivery: DeliveryRecord | undefined;

  const allowEmail = userRow.email_notifications !== 0;
  const allowSms = userRow.sms_notifications !== 0;

  if (allowEmail && isRealEmail(userRow.email)) {
    const emailSubject = `[Karya Nirvahak] ${input.title}`;
    const emailBody = `Hi ${userRow.name},\n\n${input.message}${input.link ? `\n\nView details: ${input.link}` : ''}\n\n— Karya Nirvahak`;
    const res = await sendEmailNotification({
      to: userRow.email,
      subject: emailSubject,
      text: emailBody,
    });
    const delId = generateId('dlv');
    insertDelivery.run(
      delId,
      userRow.id,
      input.orderId || null,
      'email',
      userRow.email,
      emailSubject,
      emailBody,
      res.provider,
      res.status,
      res.messageId,
      res.error
    );
    emailDelivery = {
      id: delId,
      channel: 'email',
      recipient: userRow.email,
      subject: emailSubject,
      body: emailBody,
      provider: res.provider,
      status: res.status,
      providerMessageId: res.messageId,
      errorMessage: res.error,
      createdAt: new Date().toISOString(),
    };
  }

  const normalizedPhone = normalizePhone(userRow.phone || '');
  if (allowSms && normalizedPhone.length >= 10) {
    const smsText = `Karya Nirvahak: ${input.title} - ${input.message}`.slice(0, 280);
    const res = await sendSmsNotification({ to: normalizedPhone, message: smsText });
    const delId = generateId('dlv');
    insertDelivery.run(
      delId,
      userRow.id,
      input.orderId || null,
      'sms',
      normalizedPhone,
      null,
      smsText,
      res.provider,
      res.status,
      res.messageId,
      res.error
    );
    smsDelivery = {
      id: delId,
      channel: 'sms',
      recipient: normalizedPhone,
      subject: null,
      body: smsText,
      provider: res.provider,
      status: res.status,
      providerMessageId: res.messageId,
      errorMessage: res.error,
      createdAt: new Date().toISOString(),
    };
  }

  return { notificationId: notifId, emailDelivery, smsDelivery };
}
