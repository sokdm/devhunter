const nodemailer = require('nodemailer');
const env = require('../../config/env');
const logger = require('../../config/logger');
const crypto = require('node:crypto');
const { SuppressionRecord } = require('../../models');

let transporter;
function getTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.EMAIL_FROM_ADDRESS) {
    const err = new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM_ADDRESS.');
    err.status = 503; throw err;
  }
  if (!transporter) transporter = nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } });
  return transporter;
}
async function sendEmail({ to, subject, text, html }) {
  if (!to || !subject || (!text && !html)) { const err = new Error('Recipient, subject, and message body are required'); err.status = 400; throw err; }
  const recipients=[...new Set((Array.isArray(to)?to:[to]).map(x=>String(x).trim().toLowerCase()))];
  if (!arguments[0].ownerId) { const err=new Error('Owner context is required to enforce email suppression');err.status=400;throw err; }
  const blocked=await SuppressionRecord.findOne({ownerId:arguments[0].ownerId,email:{$in:recipients}}).lean();
  if(blocked){const err=new Error('Recipient is on the suppression list');err.status=403;throw err;}
  const info = await getTransporter().sendMail({ from: { name: env.EMAIL_FROM_NAME, address: env.EMAIL_FROM_ADDRESS }, replyTo:env.EMAIL_REPLY_TO, to:recipients, subject, text, html, headers:arguments[0].unsubscribeUrl?{'List-Unsubscribe':`<${arguments[0].unsubscribeUrl}>`,'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}:undefined, messageId:arguments[0].messageId });
  logger.info({ messageId: info.messageId, accepted: info.accepted?.length || 0 }, 'Email sent');
  return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected };
}
function sanitizeHtml(value=''){return String(value).replace(/<\s*(script|style|iframe|object|embed|form|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'').replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi,'$1="#"').replace(/<\s*(script|iframe|object|embed|form)\b[^>]*\/?\s*>/gi,'');}
function verifyUnsubscribeToken(ownerId,email,token){const secret=env.SESSION_SECRET;const expected=crypto.createHmac('sha256',secret).update(`${ownerId}:${email.toLowerCase()}`).digest('hex');return crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(String(token||'')));}
module.exports = { sendEmail, sanitizeHtml, verifyUnsubscribeToken };
