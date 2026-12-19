const mongoose = require('mongoose');
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, select: false },
  googleId: { type: String, unique: true, sparse: true, index: true },
  pictureUrl: { type: String, trim: true },
  fullName: { type: String, trim: true, maxlength: 120 },
  companyName: { type: String, trim: true, maxlength: 160 },
  aiReplyMode: { type: String, enum: ['review', 'auto_send'], default: 'review' },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false }
}, { timestamps: true, versionKey: false });
module.exports = mongoose.models.User || mongoose.model('User', userSchema);
