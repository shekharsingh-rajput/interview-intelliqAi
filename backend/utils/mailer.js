const nodemailer = require('nodemailer');

/**
 * Per-environment Nodemailer rate defaults (emails per rateDelta window).
 * Override in any environment with SMTP_RATE_LIMIT and SMTP_RATE_DELTA_MS.
 */
const ENV_MAIL_RATE_DEFAULTS = Object.freeze({
  development: { rateLimit: 2, rateDelta: 1000, maxConnections: 2 },
  staging: { rateLimit: 5, rateDelta: 1000, maxConnections: 3 },
  production: { rateLimit: 10, rateDelta: 1000, maxConnections: 5 }
});

const mailMetrics = {
  environment: process.env.NODE_ENV || 'development',
  totalSent: 0,
  totalFailed: 0,
  peakPerSecond: 0,
  sentTimestamps: [],
  lastSentAt: null,
  lastError: null
};

let cachedTransporter = null;

function getMailRateConfig() {
  const env = process.env.NODE_ENV || 'development';
  const preset = ENV_MAIL_RATE_DEFAULTS[env] || ENV_MAIL_RATE_DEFAULTS.development;

  const rateLimit = Number(process.env.SMTP_RATE_LIMIT) || preset.rateLimit;
  const rateDelta = Number(process.env.SMTP_RATE_DELTA_MS) || preset.rateDelta;
  const maxConnections = Number(process.env.SMTP_MAX_CONNECTIONS) || preset.maxConnections;

  return {
    environment: env,
    rateLimit,
    rateDelta,
    maxConnections,
    configuredMaxPerSecond: Number(((rateLimit * 1000) / rateDelta).toFixed(2))
  };
}

function createTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const { rateLimit, rateDelta, maxConnections, environment } = getMailRateConfig();
  const hasSmtpCredentials = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  if (!hasSmtpCredentials) {
    if (environment === 'production') {
      console.warn(
        '⚠️ SMTP_USER / SMTP_PASS not configured in production. Password reset emails cannot be delivered externally.'
      );
    }
    // Local dev/test fallback transport so OTP flow can be tested without real SMTP credentials
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true
    });
    return cachedTransporter;
  }

  const port = Number(String(process.env.SMTP_PORT || '').trim()) || 587;
  const secure = String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || port === 465;
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    pool: true,
    maxConnections,
    maxMessages: Infinity,
    rateDelta,
    rateLimit,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user,
      pass
    }
  });

  return cachedTransporter;
}

function pruneAndRecordSuccess() {
  const now = Date.now();
  mailMetrics.totalSent += 1;
  mailMetrics.lastSentAt = new Date(now).toISOString();
  mailMetrics.sentTimestamps.push(now);

  // Keep only the last 60s of timestamps in memory
  const minuteCutoff = now - 60000;
  mailMetrics.sentTimestamps = mailMetrics.sentTimestamps.filter((ts) => ts >= minuteCutoff);

  const secondCount = mailMetrics.sentTimestamps.filter((ts) => ts >= now - 1000).length;
  if (secondCount > mailMetrics.peakPerSecond) {
    mailMetrics.peakPerSecond = secondCount;
  }
}

function getMailThroughputStats() {
  const now = Date.now();
  const rateCfg = getMailRateConfig();
  const lastSecondCount = mailMetrics.sentTimestamps.filter((ts) => ts >= now - 1000).length;
  const lastMinuteCount = mailMetrics.sentTimestamps.filter((ts) => ts >= now - 60000).length;

  return {
    environment: rateCfg.environment,
    smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
    relayConfigured: Boolean(process.env.MAIL_RELAY_URL),
    configuredMaxPerSecond: rateCfg.configuredMaxPerSecond,
    rateLimit: rateCfg.rateLimit,
    rateDeltaMs: rateCfg.rateDelta,
    maxConnections: rateCfg.maxConnections,
    emailsSentLastSecond: lastSecondCount,
    emailsSentLastMinute: lastMinuteCount,
    peakEmailsPerSecond: mailMetrics.peakPerSecond,
    totalSent: mailMetrics.totalSent,
    totalFailed: mailMetrics.totalFailed,
    lastSentAt: mailMetrics.lastSentAt,
    lastError: mailMetrics.lastError
  };
}

async function verifyMailConnection() {
  if (process.env.MAIL_RELAY_URL) {
    const fetch = (await import('node-fetch')).default;
    const res = await fetch(String(process.env.MAIL_RELAY_URL).trim());
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      mode: 'vercel-nodemailer-relay',
      ...data
    };
  }

  const transporter = createTransporter();
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return { ok: false, reason: 'SMTP_USER or SMTP_PASS is missing' };
  }
  await transporter.verify();
  return { ok: true, mode: 'direct-smtp', host: String(process.env.SMTP_HOST || 'smtp.gmail.com').trim(), port: Number(String(process.env.SMTP_PORT || '').trim()) || 587 };
}

async function sendViaVercelRelay({ to, subject, text, html }) {
  const fetch = (await import('node-fetch')).default;
  const response = await fetch(String(process.env.MAIL_RELAY_URL).trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-mail-secret': String(process.env.MAIL_RELAY_SECRET || '').trim()
    },
    body: JSON.stringify({ to, subject, text, html })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    const err = new Error(data.message || `Mail relay failed with status ${response.status}`);
    err.code = data.code || `HTTP_${response.status}`;
    throw err;
  }
  return data;
}

async function sendPasswordResetOtp({ to, name, otp, expiresMinutes = 10 }) {
  const transporter = createTransporter();
  const fromAddress =
    process.env.EMAIL_FROM || process.env.SMTP_USER || 'IntelliqAI <noreply@intelliqai.com>';
  const firstName = (name || 'there').split(' ')[0];

  const html = `
    <div style="background:#F4EFE6;padding:32px 16px;font-family:'Segoe UI',Arial,sans-serif;color:#201B16;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E9E0D0;border-radius:20px;padding:32px;">
        <div style="font-size:20px;font-weight:700;color:#201B16;margin-bottom:8px;">
          intelliq<span style="color:#B5573B;">AI</span>
        </div>
        <h1 style="font-size:22px;margin:0 0 12px;color:#201B16;">Password Reset OTP</h1>
        <p style="font-size:15px;line-height:1.6;color:#5B5249;margin:0 0 20px;">
          Hi ${firstName}, use the verification code below to reset your IntelliqAI password.
          This code expires in <strong>${expiresMinutes} minutes</strong>.
        </p>
        <div style="background:#F4EFE6;border:1px dashed #B5573B;border-radius:14px;padding:18px;text-align:center;margin-bottom:20px;">
          <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#B5573B;">${otp}</span>
        </div>
        <p style="font-size:13px;line-height:1.5;color:#5B5249;margin:0;">
          If you didn't request a password reset, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  const text = `Hi ${firstName},\n\nYour IntelliqAI password reset OTP is: ${otp}\nThis code expires in ${expiresMinutes} minutes.\n\nIf you didn't request this, you can safely ignore this email.`;

  const subject = `${otp} is your IntelliqAI password reset OTP`;

  try {
    let info;
    if (process.env.MAIL_RELAY_URL) {
      info = await sendViaVercelRelay({ to, subject, text, html });
    } else {
      info = await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        html
      });
    }

    pruneAndRecordSuccess();

    if (!process.env.MAIL_RELAY_URL && (!process.env.SMTP_USER || !process.env.SMTP_PASS)) {
      console.log(`📧 [DEV MAIL FALLBACK] Password reset OTP for ${to}: ${otp}`);
    }

    return info;
  } catch (error) {
    mailMetrics.totalFailed += 1;
    mailMetrics.lastError = `${error.code || 'ERR'}: ${error.message}`;
    throw error;
  }
}

module.exports = {
  ENV_MAIL_RATE_DEFAULTS,
  getMailRateConfig,
  getMailThroughputStats,
  verifyMailConnection,
  sendPasswordResetOtp
};
