const test=require('node:test');const assert=require('node:assert/strict');
const googleAuth=require('../src/services/auth/google');
test('Google sign-in requests only OpenID identity scopes',()=>{assert.deepEqual(googleAuth.scopes,['openid','email','profile']);});
test('Google OAuth state and nonce are cryptographically random values',()=>{const a=googleAuth.createState(),b=googleAuth.createState();assert.equal(a.state.length,43);assert.equal(a.nonce.length,43);assert.notEqual(a.state,b.state);assert.notEqual(a.nonce,b.nonce);});
