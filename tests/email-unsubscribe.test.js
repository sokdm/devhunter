const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SESSION_SECRET='test-session-secret-which-is-long-enough-for-signing';
process.env.UNSUBSCRIBE_BASE_URL='https://app.example.test';
const env=require('../src/config/env');
const {createUnsubscribeUrl,verifyUnsubscribeToken}=require('../src/services/email');

test('unsubscribe URL signs the exact owner and lowercased address',()=>{
  const url=new URL(createUnsubscribeUrl('owner-1','Client@Example.com'));
  assert.equal(url.origin,'https://app.example.test');
  assert.equal(url.pathname,'/api/email/unsubscribe/owner-1/client%40example.com/'+require('node:crypto').createHmac('sha256',env.SESSION_SECRET).update('owner-1:client@example.com').digest('hex'));
  const token=url.pathname.split('/').at(-1);
  assert.equal(verifyUnsubscribeToken('owner-1','client@example.com',token),true);
  assert.equal(verifyUnsubscribeToken('owner-2','client@example.com',token),false);
  assert.equal(verifyUnsubscribeToken('owner-1','other@example.com',token),false);
  assert.equal(verifyUnsubscribeToken('owner-1','client@example.com','x'),false);
});
