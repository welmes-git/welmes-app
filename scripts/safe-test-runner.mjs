import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { safeTestEnvironment } from './lib/test-target-safety.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guard = path.join(root, 'scripts/test-network-guard.mjs');
const env = safeTestEnvironment();
env.NODE_OPTIONS = `--import=${guard}`;

if (process.env.WELMES_TEST_GOOGLE_OAUTH === '1' || process.argv.includes('tests/google-oauth.browser.mjs') || process.argv.includes('--browser-audit')) {
  env.WELMES_TEST_GOOGLE_OAUTH = '1';
  env.VITE_GOOGLE_AUTH_ENABLED = 'true';
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

const args = process.argv.slice(2);
let testFiles;
if (args[0] === '--all') {
  testFiles = readdirSync(path.join(root, 'tests'))
    .filter((name) => name.endsWith('.test.mjs'))
    .sort()
    .map((name) => path.join('tests', name));
} else if (args[0] === '--ssr') {
  const buildStatus = run('npm', ['run', 'build']);
  if (buildStatus !== 0) process.exit(buildStatus);
  testFiles = ['tests/ssr-http.http.mjs'];
} else if (args[0] === '--browser-audit') {
  testFiles = [
    'tests/member-registration.browser.mjs', 'tests/auth-recovery.browser.mjs',
    'tests/google-oauth.browser.mjs',
    'tests/account.browser.mjs', 'tests/brands.browser.mjs', 'tests/traffic-consent.browser.mjs',
    'tests/order-print.browser.mjs', 'tests/cart-dialog.browser.mjs', 'tests/checkout-recovery.browser.mjs',
    'tests/locale-loading.browser.mjs', 'tests/commercial-workflow.browser.mjs',
    'tests/public-route-loading.browser.mjs', 'tests/about.browser.mjs', 'tests/member-suspension.browser.mjs',
    'tests/operations-health.browser.mjs', 'tests/supply-evidence.browser.mjs',
    'tests/fulfilment-ledger.browser.mjs', 'tests/commerce-measurement.browser.mjs',
    'tests/product-review.browser.mjs', 'tests/evidence-response-validation.browser.mjs',
    'tests/market-ranking.browser.mjs',
  ];
} else if (args[0] === '--naming') {
  testFiles = readdirSync(path.join(root, 'tests'))
    .filter((name) => (name.startsWith('product-name-') && name.endsWith('.test.mjs'))
      || ['name-review.test.mjs', 'product-url-search.test.mjs'].includes(name))
    .sort()
    .map((name) => path.join('tests', name));
} else {
  testFiles = args;
}

if (!testFiles.length) {
  console.error('Provide test paths, --all, --ssr, --naming, or --browser-audit.');
  process.exit(2);
}

for (const testFile of testFiles) {
  const absolute = path.resolve(root, testFile);
  if (!absolute.startsWith(path.join(root, 'tests') + path.sep)) {
    console.error('Only repository tests may run through this command.');
    process.exit(2);
  }
}

const testArgs = ['--test'];
// Browser files start Vite against shared build/cache outputs. Run them in
// sequence so a second fixture cannot race dependency optimization or builds.
if (testFiles.some(file => file.endsWith('.browser.mjs'))) testArgs.push('--test-concurrency=1');
process.exit(run(process.execPath, [...testArgs, ...testFiles]));
