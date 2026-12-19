const crypto = require('node:crypto');
const { AIResponse, EmailMessage, EmailThread, Contact, Business, User, Integration, Notification } = require('../../models');
const { generateReply } = require('./ai-reply');
const { sendApproved } = require('./thread-service');
const { recordActivity } = require('../activity');

function sourceKey(messageId) {
  return `gmail-auto-${crypto.createHash('sha256').update(String(messageId)).digest('hex').slice(0, 40)}`;
}

// Process only messages in the exact Gmail thread containing a sent message to
// a known contact. Subject-only matches are not sufficient for automation.
async function autoReply({ ownerId, inboundMessageId, aiResponseId }) {
  const [user, inbound] = await Promise.all([
    User.findById(ownerId).select('aiReplyMode').lean(),
    EmailMessage.findOne({ _id: inboundMessageId, ownerId, direction: 'inbound' }).lean()
  ]);
  const response = await AIResponse.findOne({ _id: aiResponseId, ownerId });
  if (!response) throw new Error('Queued AI response record was not found');
  if (response.status === 'sent') return { sent: true, duplicate: true };
  if (!inbound) throw new Error('Source prospect message was not found');
  if ((user?.aiReplyMode || 'review') !== response.mode) {
    response.status = 'dismissed';
    response.failureReason = 'The AI reply policy changed before processing.';
    await response.save();
    return { sent: false, skipped: true };
  }
  const latestInbound = await EmailMessage.findOne({ ownerId, threadId: inbound.threadId, direction: 'inbound' }).sort({ receivedAt: -1, createdAt: -1 }).select('_id').lean();
  if (!latestInbound || String(latestInbound._id) !== String(inbound._id)) {
    response.status = 'dismissed';
    response.failureReason = 'A newer prospect message arrived before this reply could be prepared.';
    await response.save();
    return { sent: false, skipped: true };
  }
  const thread = await EmailThread.findOne({ _id: inbound.threadId, ownerId, provider: 'gmail' });
  const contact = response.contactId ? await Contact.findOne({ _id: response.contactId, ownerId }).lean() : null;
  const business = response.businessId ? await Business.findOne({ _id: response.businessId, ownerId }).select('_id').lean() : null;
  const priorOutbound = thread && inbound.providerThreadId && inbound.providerThreadId === thread.providerThreadId
    ? await EmailMessage.findOne({ ownerId, threadId: thread._id, direction: 'outbound', providerMessageId: { $exists: true, $ne: null } }).sort({ sentAt: -1 }).lean()
    : null;
  if (!thread || !contact || !business || String(contact.businessId) !== String(business._id) || contact.email?.toLowerCase() !== inbound.fromEmail?.toLowerCase() || !priorOutbound) {
    response.status = 'dismissed';
    response.failureReason = 'Message could not be confirmed as a reply to a sent prospect conversation.';
    await response.save();
    return { sent: false, skipped: true };
  }
  if (!thread.contactId || !thread.businessId) {
    thread.contactId = contact._id;
    thread.businessId = business._id;
    await thread.save();
  }
  const gmail = await Integration.findOne({ ownerId, provider: 'gmail', status: 'connected' }).select('_id').lean();
  if (!gmail) throw new Error('Gmail is disconnected; the AI reply was not sent');
  const priorSend = await EmailMessage.findOne({ ownerId, idempotencyKey: response.idempotencyKey }).lean();
  if (priorSend) {
    response.status = 'sent';
    response.providerMessageId = priorSend.providerMessageId;
    await response.save();
    return { sent: true, duplicate: true };
  }

  response.status = 'sending';
  response.failureReason = undefined;
  await response.save();
  try {
    const generated = await generateReply({ ownerId, threadId: String(thread._id), tone: 'professional', length: 'normal' });
    response.responseText = generated.body;
    response.tone = generated.tone;
    response.contextMessages = generated.contextMessages;

    if (response.mode === 'review') {
      response.status = 'pending_review';
      await response.save();
      await Notification.create({ ownerId, type: 'email.ai_reply.review', title: 'AI reply ready for review', body: `A reply to ${contact.email} is ready. Review it in the Gmail conversation before sending.`, data: { threadId: String(thread._id), aiResponseId: String(response._id) } });
      await recordActivity({ ownerId, eventType: 'email.ai_reply.review_ready', action: 'AI reply generated and queued for your review', entityType: 'email_thread', entityId: thread._id, status: 'pending_review', details: { aiResponseId: String(response._id), sourceMessageId: String(inbound._id) } });
      return { sent: false, pendingReview: true, aiResponseId: String(response._id) };
    }

    const currentUser = await User.findById(ownerId).select('aiReplyMode').lean();
    if (currentUser?.aiReplyMode !== 'auto_send') {
      response.status = 'dismissed';
      response.failureReason = 'Automatic sending was disabled before delivery.';
      await response.save();
      return { sent: false, skipped: true };
    }
    const subject = /^re:/i.test(thread.subject || '') ? thread.subject : `Re: ${thread.subject || ''}`;
    const result = await sendApproved(ownerId, {
      threadId: String(thread._id),
      to: [inbound.fromEmail],
      subject,
      text: generated.body,
      idempotencyKey: response.idempotencyKey,
      replyToMessageId: inbound.rfcMessageId || inbound.providerMessageId,
      references: [...new Set([...(inbound.references || []), inbound.rfcMessageId].filter(Boolean))]
    });
    response.status = 'sent';
    response.providerMessageId = result.message.providerMessageId;
    await response.save();
    await recordActivity({ ownerId, eventType: 'email.ai_reply.auto_sent', action: 'AI reply automatically sent to confirmed prospect', entityType: 'email_thread', entityId: thread._id, status: 'sent', details: { aiResponseId: String(response._id), sourceMessageId: String(inbound._id) } });
    return { sent: true, messageId: String(result.message._id) };
  } catch (error) {
    response.status = 'failed';
    response.failureReason = String(error.message || error).slice(0, 1000);
    await response.save();
    await Notification.create({ ownerId, type: 'email.ai_reply.failed', title: response.mode === 'review' ? 'AI reply could not be prepared' : 'Automatic AI reply was not sent', body: response.failureReason, data: { threadId: String(thread._id), aiResponseId: String(response._id) } });
    await recordActivity({ ownerId, eventType: 'email.ai_reply.process_failed', action: response.mode === 'review' ? 'AI reply generation failed' : 'Automatic AI reply failed; no message was sent', entityType: 'email_thread', entityId: thread._id, status: 'failed', details: { aiResponseId: String(response._id), error: response.failureReason } });
    throw error;
  }
}

module.exports = { autoReply, sourceKey };
