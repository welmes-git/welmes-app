const SUPABASE_PROJECT_REF = /^[a-z0-9]{20}$/;

function required(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`SAFE_TARGET_REQUIRED:${key}`);
  return value;
}

export function supabaseProjectRef(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('INVALID_SUPABASE_TARGET');
  }
  const match = url.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/);
  if (url.protocol !== 'https:' || !match || url.pathname !== '/' || url.search || url.hash || url.port) {
    throw new Error('INVALID_SUPABASE_TARGET');
  }
  return match[1];
}

export function paymentVerificationTarget(env) {
  const environment = required(env, 'WELMES_ENVIRONMENT');
  if (!['sandbox', 'staging'].includes(environment)) throw new Error('UNSAFE_ENVIRONMENT');

  const actualUrl = required(env, 'WELMES_TEST_SUPABASE_URL');
  const allowedUrl = required(env, 'WELMES_ALLOWED_TEST_SUPABASE_URL');
  const actualRef = supabaseProjectRef(actualUrl);
  const allowedRef = required(env, 'WELMES_ALLOWED_TEST_SUPABASE_PROJECT_REF');
  const productionRef = required(env, 'WELMES_PRODUCTION_SUPABASE_PROJECT_REF');
  required(env, 'WELMES_TEST_SUPABASE_ANON_KEY');
  required(env, 'WELMES_TEST_PAYPAL_CLIENT_ID');
  required(env, 'WELMES_TEST_PAYPAL_CLIENT_SECRET');

  if (actualUrl !== allowedUrl || actualRef !== allowedRef || !SUPABASE_PROJECT_REF.test(allowedRef)) {
    throw new Error('SUPABASE_TARGET_MISMATCH');
  }
  if (!SUPABASE_PROJECT_REF.test(productionRef) || actualRef === productionRef) {
    throw new Error('PRODUCTION_TARGET_REJECTED');
  }
  if (env.PAYPAL_ENV !== 'sandbox') throw new Error('PAYPAL_LIVE_OR_UNKNOWN_REJECTED');

  return {
    environment,
    supabaseOrigin: new URL(actualUrl).origin,
    supabaseProjectRef: actualRef,
    paypalOrigin: 'https://api-m.sandbox.paypal.com',
  };
}

export function createTargetBoundFetch(allowedOrigins, fetchImpl = globalThis.fetch) {
  const allowed = new Set(allowedOrigins);
  return (input, init = {}) => {
    let url;
    try {
      url = new URL(input instanceof Request ? input.url : String(input));
    } catch {
      throw new Error('OUTBOUND_TARGET_REJECTED');
    }
    if (!allowed.has(url.origin)) throw new Error('OUTBOUND_TARGET_REJECTED');
    return fetchImpl(input, { ...init, redirect: 'error' });
  };
}

const SAFE_PROCESS_KEYS = [
  'PATH', 'HOME', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'LC_ALL', 'TERM', 'CI',
  'SYSTEMROOT', 'WINDIR', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA',
];

function isolatedDatabaseUrl(source, key, databaseName) {
  const raw = source[key];
  if (!raw) return undefined;
  let url;
  try { url = new URL(raw); } catch { throw new Error(`UNSAFE_TEST_DATABASE_URL:${key}`); }
  const allowedTargets = [{ port: '55437', pathname: `/${databaseName}` }];
  if (key === 'SUPPORT_TEST_DATABASE_URL') allowedTargets.push({ port: '55438', pathname: '/welmes_support_test_release_20261210' });
  if (key === 'LIFETIME_TEST_DATABASE_URL') allowedTargets.push({ port: '55438', pathname: '/welmes_lifetime_release_20261210' });
  if (!['postgres:', 'postgresql:'].includes(url.protocol)
    || !['127.0.0.1', 'localhost'].includes(url.hostname)
    || !allowedTargets.some(target => url.port === target.port && url.pathname === target.pathname)
    || url.password || url.search || url.hash) {
    throw new Error(`UNSAFE_TEST_DATABASE_URL:${key}`);
  }
  return raw;
}

export function safeTestEnvironment(source = process.env) {
  const env = Object.fromEntries(SAFE_PROCESS_KEYS.flatMap((key) => source[key] ? [[key, source[key]]] : []));
  env.WELMES_TEST_MODE = '1';
  env.VITE_SUPABASE_URL = 'https://fixture-project000000000000.supabase.co';
  env.VITE_SUPABASE_ANON_KEY = 'test-only-public-key';
  env.VITE_GOOGLE_AUTH_ENABLED = source.WELMES_TEST_GOOGLE_OAUTH === '1' ? 'true' : 'false';
  env.VITE_PUBLIC_SITE_URL = 'http://127.0.0.1:4297';
  if (source.WELMES_TEST_TRAFFIC_SSR === '1') {
    env.VITE_TRAFFIC_ANALYTICS_ENABLED = '1';
    env.TEST_TRAFFIC_SSR_ENABLED = '1';
  }
  env.VITE_PAYPAL_CLIENT_ID = '';
  env.VITE_TRAFFIC_ANALYTICS_ENABLED = source.WELMES_TEST_TRAFFIC_SSR === '1' ? '1' : '0';
  env.SUPABASE_URL = 'http://127.0.0.1:54321';
  env.SUPABASE_ANON_KEY = 'test-only-public-key';
  env.SUPABASE_SERVICE_ROLE_KEY = '';
  env.PAYPAL_ENV = '';
  env.PAYPAL_CLIENT_ID = '';
  env.PAYPAL_CLIENT_SECRET = '';
  const affiliateDatabase = isolatedDatabaseUrl(source, 'AFFILIATE_TEST_DATABASE_URL', 'welmes_affiliate_test');
  const supportDatabase = isolatedDatabaseUrl(source, 'SUPPORT_TEST_DATABASE_URL', 'welmes_support_test');
  const lifetimeDatabase = isolatedDatabaseUrl(source, 'LIFETIME_TEST_DATABASE_URL', 'welmes_lifetime_test_20261210');
  if (affiliateDatabase) env.AFFILIATE_TEST_DATABASE_URL = affiliateDatabase;
  if (supportDatabase) env.SUPPORT_TEST_DATABASE_URL = supportDatabase;
  if (lifetimeDatabase) {
    env.WELMES_LIFETIME_DATABASE_URL = lifetimeDatabase;
    env.WELMES_LIFETIME_POSTGRES_TEST = '1';
  }
  if (source.WELMES_TEST_GOOGLE_OAUTH === '1') env.WELMES_TEST_GOOGLE_OAUTH = '1';
  return env;
}
