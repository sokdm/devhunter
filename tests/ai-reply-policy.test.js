const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/User');
const { sourceKey } = require('../src/services/email/auto-reply');

test('AI replies default to review until a user explicitly enables automatic sending', () => {
  assert.equal(User.schema.path('aiReplyMode').defaultValue, 'review');
});

test('automatic reply idempotency keys are stable, opaque, and within queue limits', () => {
  const first = sourceKey('gmail-message-123');
  assert.equal(first, sourceKey('gmail-message-123'));
  assert.notEqual(first, sourceKey('gmail-message-456'));
  assert.match(first, /^gmail-auto-[a-f0-9]{40}$/);
  assert.ok(first.length >= 12 && first.length <= 100);
});
