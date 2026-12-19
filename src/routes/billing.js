const express = require('express');
const mongoose = require('mongoose');
const { Subscription, PaymentRecord, UsageRecord } = require('../models');
const router = express.Router();
router.get('/current', async (req, res, next) => {
  try {
    const ownerId = new mongoose.Types.ObjectId(req.session.user.id);
    const subscription = await Subscription.findOne({ ownerId, status: { $in: ['active','pending','past_due'] } }).populate('planId', 'slug name description priceCents currency interval limits features').sort({ createdAt: -1 }).lean();
    const since = subscription?.currentPeriodStart || new Date(Date.now() - 30 * 86400000);
    const until = subscription?.currentPeriodEnd || new Date();
    const usage = await UsageRecord.aggregate([{ $match: { ownerId, periodStart: { $gte: since }, periodEnd: { $lte: until } } }, { $group: { _id: '$metric', quantity: { $sum: '$quantity' } } }]);
    const payments = await PaymentRecord.find({ ownerId }).select('amountCents currency status verifiedAt createdAt').sort({ createdAt: -1 }).limit(20).lean();
    res.json({ subscription, usage: Object.fromEntries(usage.map(item => [item._id, item.quantity])), payments, billingEnabled: false, message: 'Payments and subscription activation are unavailable until a payment provider and verification flow are configured.' });
  } catch (error) { next(error); }
});
module.exports = router;
