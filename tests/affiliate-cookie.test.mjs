import test from 'node:test';
import assert from 'node:assert/strict';
import { affiliateCookieToken, signAffiliateToken, verifyAffiliateCookie } from '../server/affiliate-cookie.mjs';

const secret = 'test-only-affiliate-cookie-secret-with-sufficient-entropy';

test('signed affiliate cookie exposes only an opaque token hash and rejects tampering', () => {
  const token = 'A'.repeat(43);
  const signed = signAffiliateToken(token, secret);
  const hash = verifyAffiliateCookie(signed, secret);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(verifyAffiliateCookie(`${signed}x`, secret), null);
  assert.equal(verifyAffiliateCookie(signed, 'a-different-cookie-secret-that-is-long-enough'), null);
  assert.equal(verifyAffiliateCookie(signed, ''), null);
});

test('cookie parser ignores other cookies and malformed referral values', () => {
  const signed = signAffiliateToken('B'.repeat(43), secret);
  const headers = new Headers({ cookie: `theme=light; welmes-affiliate=${signed}; locale=en` });
  assert.match(affiliateCookieToken(headers, secret), /^[a-f0-9]{64}$/);
  assert.equal(affiliateCookieToken(new Headers({ cookie: 'theme=light; welmes-affiliate=nope' }), secret), null);
  assert.equal(affiliateCookieToken(new Headers(), secret), null);
});
