import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PASSWORD_LENGTH, validEmail, safeReturnTo, authErrorKey } from '../src/lib/authFlow.ts';
import { recoveryCopy, recoveryHtml, recoverySubject } from '../scripts/build-recovery-email.mjs';
import { renderEmail } from '../scripts/build-auth-email.mjs';

test('auth inputs preserve passwords and reject invalid emails and unsafe return destinations', () => {
 assert.equal(MIN_PASSWORD_LENGTH,8);
 assert.equal(validEmail(' buyer@example.test '),true);
 for (const value of ['invalid','a@b','a b@example.test']) assert.equal(validEmail(value),false);
 for (const value of ['https://evil.test','//evil.test','/\\evil.test','/login','/ko/login','/ja/reset-password?x=1','/reset-password?x=1','/\u0000bad']) assert.equal(safeReturnTo(value),null,value);
 assert.equal(safeReturnTo('/products?search=face'),'/products?search=face');
 assert.equal(safeReturnTo('/ko/account?tab=orders'),'/account?tab=orders');
});
test('auth errors have actionable localized categories without exposing server strings', () => {
 assert.equal(authErrorKey({code:'email_not_confirmed'}),'authFlow.unconfirmed');
 assert.equal(authErrorKey({status:429}),'authFlow.rateLimited');
 assert.equal(authErrorKey({message:'secret technical text'}),'authFlow.tryAgain');
});
test('recovery email uses the confirmation design and preserves the actual auth link', () => {
 assert.deepEqual(Object.keys(recoveryCopy).sort(), ['en','ko','ja','zh','es','fr','de','vi','th','id','fil','ru'].sort());
 const template=recoveryHtml();
 assert.equal((template.match(/\{\{ \.ConfirmationURL \}\}/g)||[]).length,3);
 assert.ok(recoverySubject.includes('.Data.language'));
 for(const lang of Object.keys(recoveryCopy)) {
  const html=renderEmail(lang,recoveryCopy,'reset-password');
  assert.ok(html.includes(recoveryCopy[lang].title));
  assert.ok(html.includes('#f6efe2'));assert.ok(html.includes('max-width:560px'));
  assert.ok(html.includes('reset-password#preview-only'));
 }
});
