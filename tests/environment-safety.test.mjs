import test from 'node:test';
import assert from 'node:assert/strict';
import { createTargetBoundFetch, paymentVerificationTarget, safeTestEnvironment } from '../scripts/lib/test-target-safety.mjs';

const staging = {
  WELMES_ENVIRONMENT: 'staging',
  WELMES_TEST_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  WELMES_ALLOWED_TEST_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  WELMES_ALLOWED_TEST_SUPABASE_PROJECT_REF: 'abcdefghijklmnopqrst',
  WELMES_PRODUCTION_SUPABASE_PROJECT_REF: 'zzzzzzzzzzzzzzzzzzzz',
  WELMES_TEST_SUPABASE_ANON_KEY: 'staging-test-anon',
  WELMES_TEST_PAYPAL_CLIENT_ID: 'sandbox-client',
  WELMES_TEST_PAYPAL_CLIENT_SECRET: 'sandbox-secret',
  PAYPAL_ENV: 'sandbox',
};

test('payment verification requires exact non-production Supabase identity and PayPal Sandbox', () => {
  const target = paymentVerificationTarget(staging);
  assert.deepEqual(target, {
    environment: 'staging',
    supabaseOrigin: 'https://abcdefghijklmnopqrst.supabase.co',
    supabaseProjectRef: 'abcdefghijklmnopqrst',
    paypalOrigin: 'https://api-m.sandbox.paypal.com',
  });

  assert.throws(() => paymentVerificationTarget({ ...staging, WELMES_ENVIRONMENT: 'production' }), /UNSAFE_ENVIRONMENT/);
  assert.throws(() => paymentVerificationTarget({ ...staging, PAYPAL_ENV: 'live' }), /PAYPAL_LIVE_OR_UNKNOWN_REJECTED/);
  assert.throws(() => paymentVerificationTarget({ ...staging, WELMES_TEST_SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co' }), /SUPABASE_TARGET_MISMATCH/);
  assert.throws(() => paymentVerificationTarget({ ...staging, WELMES_PRODUCTION_SUPABASE_PROJECT_REF: 'abcdefghijklmnopqrst' }), /PRODUCTION_TARGET_REJECTED/);
  assert.throws(() => paymentVerificationTarget({ ...staging, WELMES_ALLOWED_TEST_SUPABASE_URL: undefined }), /SAFE_TARGET_REQUIRED/);
});

test('target-bound HTTP guard rejects an unapproved production origin before calling fetch', async () => {
  let requests = 0;
  const guardedFetch = createTargetBoundFetch([
    'https://abcdefghijklmnopqrst.supabase.co',
    'https://api-m.sandbox.paypal.com',
  ], async () => {
    requests += 1;
    return new Response('ok');
  });

  assert.throws(() => guardedFetch('https://api-m.paypal.com/v1/oauth2/token'), /OUTBOUND_TARGET_REJECTED/);
  assert.equal(requests, 0);
  assert.equal(await (await guardedFetch('https://api-m.sandbox.paypal.com/v1/oauth2/token')).text(), 'ok');
  assert.equal(requests, 1);
});

test('safe test runner environment excludes inherited production credentials and points browser fixtures at a non-production host', () => {
  const env = safeTestEnvironment({
    PATH: '/usr/bin',
    SUPABASE_SERVICE_ROLE_KEY: 'production-secret',
    PAYPAL_CLIENT_SECRET: 'live-secret',
    WELMES_ADMIN_PASSWORD: 'production-password',
    VITE_SUPABASE_URL: 'https://production-project.supabase.co',
  });

  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.WELMES_TEST_MODE, '1');
  assert.match(env.VITE_SUPABASE_URL, /^https:\/\/.*\.supabase\.co$/);
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, '');
  assert.equal(env.PAYPAL_CLIENT_SECRET, '');
  assert.equal(env.WELMES_ADMIN_PASSWORD, undefined);
  assert.equal(env.VITE_SUPABASE_URL.includes('production-project'), false);
  assert.equal(env.VITE_GOOGLE_AUTH_ENABLED, 'false');
});

test('Google OAuth is disabled by default and only enabled by the explicit local browser-test switch',()=>{
 const enabled=safeTestEnvironment({WELMES_TEST_GOOGLE_OAUTH:'1'});
 assert.equal(enabled.VITE_GOOGLE_AUTH_ENABLED,'true');
 assert.equal(enabled.WELMES_TEST_GOOGLE_OAUTH,'1');
 assert.equal(enabled.SUPABASE_SERVICE_ROLE_KEY,'');
 assert.equal(enabled.VITE_SUPABASE_URL,'https://fixture-project000000000000.supabase.co');
});

test('safe runner forwards only dedicated loopback PostgreSQL test databases', () => {
  const env = safeTestEnvironment({
    PATH: '/usr/bin',
    AFFILIATE_TEST_DATABASE_URL: 'postgres://tester@127.0.0.1:55437/welmes_affiliate_test',
    SUPPORT_TEST_DATABASE_URL: 'postgres://tester@localhost:55437/welmes_support_test',
  });
  assert.equal(env.AFFILIATE_TEST_DATABASE_URL, 'postgres://tester@127.0.0.1:55437/welmes_affiliate_test');
  assert.equal(env.SUPPORT_TEST_DATABASE_URL, 'postgres://tester@localhost:55437/welmes_support_test');
  const lifetime=safeTestEnvironment({PATH:'/usr/bin',LIFETIME_TEST_DATABASE_URL:'postgres://tester@127.0.0.1:55437/welmes_lifetime_test_20261210'});
  assert.equal(lifetime.WELMES_LIFETIME_DATABASE_URL,'postgres://tester@127.0.0.1:55437/welmes_lifetime_test_20261210');
  assert.equal(lifetime.WELMES_LIFETIME_POSTGRES_TEST,'1');
  const release = safeTestEnvironment({
    LIFETIME_TEST_DATABASE_URL:'postgres://postgres@127.0.0.1:55438/welmes_lifetime_release_20261210',
    SUPPORT_TEST_DATABASE_URL:'postgres://postgres@127.0.0.1:55438/welmes_support_test_release_20261210',
  });
  assert.equal(release.WELMES_LIFETIME_DATABASE_URL,'postgres://postgres@127.0.0.1:55438/welmes_lifetime_release_20261210');
  assert.equal(release.SUPPORT_TEST_DATABASE_URL,'postgres://postgres@127.0.0.1:55438/welmes_support_test_release_20261210');
  assert.throws(() => safeTestEnvironment({SUPPORT_TEST_DATABASE_URL:'postgres://postgres@127.0.0.1:55438/postgres'}), /UNSAFE_TEST_DATABASE_URL/);
  assert.throws(() => safeTestEnvironment({LIFETIME_TEST_DATABASE_URL:'postgres://tester@evil.example:55437/welmes_lifetime_test_20261210'}), /UNSAFE_TEST_DATABASE_URL/);
  assert.throws(() => safeTestEnvironment({ AFFILIATE_TEST_DATABASE_URL: 'postgres://user:pass@db.prod:5432/postgres' }), /UNSAFE_TEST_DATABASE_URL/);
});
