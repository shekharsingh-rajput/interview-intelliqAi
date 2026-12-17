import crypto from 'crypto';
import nodemailer from 'nodemailer';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(String(process.env.SMTP_PORT || '').trim()) || 587;
  const secure =
    String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || port === 465;
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: { user, pass }
  });

  return cachedTransporter;
}

function safeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const hasSecret = Boolean(process.env.MAIL_RELAY_SECRET);
    const hasSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
    return res.status(200).json({ ok: hasSecret && hasSmtp, hasSecret, hasSmtp });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const expectedSecret = String(process.env.MAIL_RELAY_SECRET || '').trim();
  if (!expectedSecret) {
    return res.status(503).json({
      success: false,
      message: 'MAIL_RELAY_SECRET is not configured on Vercel'
    });
  }

  const providedSecret = String(req.headers['x-mail-secret'] || '').trim();
  if (!safeEqual(providedSecret, expectedSecret)) {
    return res.status(401).json({ success: false, message: 'Unauthorized mail relay request' });
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return res.status(503).json({
      success: false,
      message: 'SMTP_USER or SMTP_PASS is not configured on Vercel'
    });
  }

  try {
    const { to, subject, text, html } = req.body || {};
    if (!to || !subject || (!text && !html)) {
      return res.status(400).json({ success: false, message: 'Missing required email fields' });
    }

    const fromAddress =
      process.env.EMAIL_FROM || process.env.SMTP_USER || 'IntelliqAI <noreply@intelliqai.com>';
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html
    });

    return res.status(200).json({ success: true, messageId: info.messageId });
  } catch (error) {
    console.error('Vercel Nodemailer relay error:', error);
    return res.status(502).json({
      success: false,
      code: error.code || null,
      message: error.message || 'Failed to send email'
    });
  }
}
