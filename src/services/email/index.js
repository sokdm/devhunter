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
async function sendEmail({ ownerId, to, cc, subject, text, html, unsubscribeUrl, inReplyTo, references }) {
  if (!to || !subject || (!text && !html)) { const err = new Error('Recipient, subject, and message body are required'); err.status = 400; throw err; }
  const recipients=[...new Set((Array.isArray(to)?to:[to]).map(x=>String(x).trim().toLowerCase()))];
  if (!ownerId) { const err=new Error('Owner context is required to enforce email suppression');err.status=400;throw err; }
  const blocked=await SuppressionRecord.findOne({ownerId,email:{$in:recipients}}).lean();
  if(blocked){const err=new Error('Recipient is on the suppression list');err.status=403;throw err;}
  const headers={};if(unsubscribeUrl){headers['List-Unsubscribe']=`<${unsubscribeUrl}>`;headers['List-Unsubscribe-Post']='List-Unsubscribe=One-Click';}if(inReplyTo)headers['In-Reply-To']=inReplyTo;if(references?.length)headers.References=references.join(' ');
  const info = await getTransporter().sendMail({ from: { name: env.EMAIL_FROM_NAME, address: env.EMAIL_FROM_ADDRESS }, replyTo:env.EMAIL_REPLY_TO, to:recipients, cc, subject, text, html, headers:Object.keys(headers).length?headers:undefined });
  logger.info({ messageId: info.messageId, accepted: info.accepted?.length || 0 }, 'Email sent');
  return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected };
}
function sanitizeHtml(value=''){return String(value).replace(/<\s*(script|style|iframe|object|embed|form|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'').replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi,'$1="#"').replace(/<\s*(script|iframe|object|embed|form)\b[^>]*\/?\s*>/gi,'');}
function verifyUnsubscribeToken(ownerId,email,token){const secret=env.SESSION_SECRET;const expected=Buffer.from(crypto.createHmac('sha256',secret).update(`${ownerId}:${email.toLowerCase()}`).digest('hex'));const actual=Buffer.from(String(token||''));return actual.length===expected.length&&crypto.timingSafeEqual(expected,actual);}
function createUnsubscribeUrl(ownerId,email){const base=(env.UNSUBSCRIBE_BASE_URL||env.PUBLIC_APP_URL||env.APP_URL).replace(/\/$/,'');const token=crypto.createHmac('sha256',env.SESSION_SECRET).update(`${ownerId}:${email.toLowerCase()}`).digest('hex');return `${base}/api/email/unsubscribe/${encodeURIComponent(ownerId)}/${encodeURIComponent(email.toLowerCase())}/${token}`;}
module.exports = { sendEmail, sanitizeHtml, verifyUnsubscribeToken, createUnsubscribeUrl };
