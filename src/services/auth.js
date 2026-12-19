const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const env = require('../config/env');
const { PlatformSetting } = require('../models');
function fail(status, message) { const e = new Error(message); e.status = status; return e; }
function safeUser(user) { return { id: user.id, email: user.email, fullName: user.fullName || '' }; }
async function signIn(email, password) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw fail(401, 'Email or password is incorrect');
  return safeUser(user);
}
async function signUp(email, password) {
  const setting = await PlatformSetting.findOne({ key: 'publicRegistrationEnabled' }).lean();
  if (!(setting ? setting.value === true : env.PUBLIC_REGISTRATION_ENABLED)) throw fail(403, 'Public registration is disabled');
  try { const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12) }); return safeUser(user); }
  catch (err) { if (err.code === 11000) throw fail(409, 'An account with this email already exists'); throw err; }
}
async function requestReset(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return;
  const token = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
  user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await require('./email').sendEmail({ to: user.email, subject: 'Reset your DevHunter AI password', text: `Use this link within one hour to reset your password: ${resetUrl}`,
    html: `<p>Use the link below within one hour to reset your DevHunter AI password.</p><p><a href="${resetUrl}">Reset password</a></p>` });
}
async function updatePassword(token, password) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) throw fail(401, 'Reset link is invalid or expired');
  user.passwordHash = await bcrypt.hash(password, 12);
  user.passwordResetTokenHash = undefined; user.passwordResetExpiresAt = undefined;
  await user.save();
}
async function registrationStatus() {
  const setting = await PlatformSetting.findOne({ key: 'publicRegistrationEnabled' }).lean();
  return setting ? setting.value === true : env.PUBLIC_REGISTRATION_ENABLED;
}
module.exports = { signIn, signUp, requestReset, updatePassword, registrationStatus };
