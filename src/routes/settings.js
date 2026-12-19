const express = require('express');
const { z } = require('zod');
const User = require('../models/User');
const router = express.Router();

router.get('/profile', async (req, res, next) => {
  try {
    const user = await User.findById(req.session.user.id).select('email fullName companyName pictureUrl createdAt');
    if (!user) return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'Account not found.' } });
    res.json({ profile: user });
  } catch (error) { next(error); }
});

router.patch('/profile', async (req, res, next) => {
  try {
    const parsed = z.object({ fullName: z.string().trim().max(120), companyName: z.string().trim().max(160) }).strict().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });
    const user = await User.findByIdAndUpdate(req.session.user.id, parsed.data, { new: true, runValidators: true }).select('email fullName companyName pictureUrl createdAt');
    if (!user) return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'Account not found.' } });
    req.session.user.fullName = user.fullName || '';
    await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
    res.json({ profile: user });
  } catch (error) { next(error); }
});

module.exports = router;
