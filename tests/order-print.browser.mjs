import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

// The test uses an invented Supabase origin, with every external request intercepted.
// No production credentials, customer data, notifications or payments are used.
const base = 'http://127.0.0.1:4211';
const fixtureOrigin = 'https://welmes-audit-fixture.supabase.co';
const uid = '00000000-0000-0000-0000-000000000001';
const member = { id: '10000000-0000-0000-0000-000000000001', auth_id: uid,
  email: 'buyer@example.test', company_name: 'Fixture Trading', representative: 'Fixture Buyer',
  phone: '+817000000000', address: 'Fixture address', business_number: 'FIXTURE-ONLY',
  business_country: 'SG', status: 'approved', is_admin: false, application_state: 'submitted' };
const user = { id: uid, email: member.email, aud: 'authenticated', role: 'authenticated',
  app_metadata: { provider: 'email' }, user_metadata: {}, email_confirmed_at: '2026-10-01T00:00:00Z' };
const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, aud: 'authenticated', role: 'authenticated' })).toString('base64url')}.fixture`;
const session = { access_token: token, refresh_token: 'fixture-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user };
const product = { id: 1, name: 'Fixture product', nameI18n: { en: 'Fixture product' }, brand: 'Fixture', wholesalePrice: 1250 };
const exportOrder = { id: 'AUDIT-EXPORT', member_id: member.id, member_name: member.company_name,
  date: '2026-10-19', status: 'pending', subtotal: 2500, vat: 0, shipping_fee: 500, total: 3000,
  payment_status: 'unpaid', payment_method: 'bank_transfer', payment_due_at: '2026-10-26T04:00:00+00:00',
  charge_currency: 'USD', charge_amount: 20.25,
  shipping_address: { company: member.company_name, recipient: 'Fixture Buyer', addressLine1: '1 Fixture Road', city: 'Singapore', country: 'Singapore', countryCode: 'SG', zipCode: '000000', phone: member.phone },
  order_items: [{ product_snapshot: product, quantity: 2 }] };
let server, browser;
before(async () => {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4211', '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, VITE_SUPABASE_URL: fixtureOrigin, VITE_SUPABASE_ANON_KEY: 'fixture-public-key', VITE_TRAFFIC_ANALYTICS_ENABLED: '0' },
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Vite startup timeout')), 15000);
    server.stdout.on('data', chunk => { if (String(chunk).includes(base)) { clearTimeout(timer); resolve(); } });
    server.on('exit', code => { clearTimeout(timer); reject(Error(`Vite exited ${code}`)); });
  });
  browser = await chromium.launch();
  await mkdir('/tmp/welmes-order-print-audit', { recursive: true });
});
after(async () => { await browser?.close(); server?.kill('SIGTERM'); });
async function setup(page, initialOrder = exportOrder) {
  const state = { order: initialOrder, fail: false, external: [] };
  await page.addInitScript(session => {
    localStorage.setItem('sb-welmes-audit-fixture-auth-token', JSON.stringify(session));
    localStorage.setItem('welmes-lang', 'en');
  }, session);
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === base) {
      if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return route.continue();
    }
    if (url.origin !== fixtureOrigin) { state.external.push(url.origin); return route.abort(); }
    let body = [];
    if (url.pathname.includes('/auth/v1/user')) body = user;
    else if (url.pathname.includes('/rest/v1/members')) body = member;
    else if (url.pathname.includes('/rest/v1/orders')) {
      if (state.fail) return route.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"Fixture failure"}' });
      body = state.order;
    } else if (url.pathname.includes('catalog_facets')) body = { total: 0, brands: [], price_min: 0, price_max: 0 };
    else if (url.pathname.includes('catalog_page')) body = { total: 0, items: [] };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return state;
}

test('print uses frozen export amounts and actual due date; fabricated company and terms are absent', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  try {
    await setup(page); await page.goto(`${base}/order/AUDIT-EXPORT/print`);
    const doc = page.locator('#print-area'); await doc.getByText('AUDIT-EXPORT', { exact: true }).waitFor();
    const text = await doc.innerText();
    assert.match(text, /Tax \(recorded\)\s*¥0/);
    assert.match(text, /Shipping \(recorded\)\s*¥500/);
    assert.match(text, /Grand Total\s*¥3,000/);
    assert.match(text, /Recorded payment amount: \$20\.25/);
    assert.match(text, /Recorded payment due: 2026-10-26T04:00:00\+00:00/);
    assert.match(text, /not a commercial invoice or packing list/);
    assert.doesNotMatch(text, /123 Teheran|123-45-67890|welmes\.kr|VAT \(10%\)|30 days|7 days|valid without a physical|remain property/);
    await page.screenshot({ path: '/tmp/welmes-order-print-audit/desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await doc.evaluate(el => el.clientWidth > 390), true, 'A4 layout is retained within a scrollable container');
    await page.screenshot({ path: '/tmp/welmes-order-print-audit/mobile.png', fullPage: true });
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('header').isVisible(), false);
    assert.equal(await page.locator('footer').isVisible(), false);
    assert.equal(await page.getByRole('button', { name: 'Save as PDF / Print' }).isVisible(), false);
    assert.equal(await doc.isVisible(), true);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('domestic and legacy orders retain recorded tax, without inventing missing due dates or freight', async () => {
  const page = await browser.newPage();
  try {
    await setup(page, { ...exportOrder, id: 'AUDIT-DOMESTIC', vat: 250, total: 2750, shipping_fee: undefined, payment_due_at: null, charge_currency: 'JPY', charge_amount: 2750 });
    await page.goto(`${base}/order/AUDIT-DOMESTIC/print`);
    const doc = page.locator('#print-area'); await doc.getByText('AUDIT-DOMESTIC', { exact: true }).waitFor();
    const text = await doc.innerText();
    assert.match(text, /Tax \(recorded\)\s*¥250/);
    assert.match(text, /Grand Total\s*¥2,750/);
    assert.doesNotMatch(text, /Recorded payment due:|Shipping \(recorded\)|30 days|7 days/);
  } finally { await page.close(); }
});

test('a failed order read offers retry and an inaccessible order never renders a document', async () => {
  const page = await browser.newPage();
  try {
    const state = await setup(page); state.fail = true;
    await page.goto(`${base}/order/AUDIT-EXPORT/print`); await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('#print-area').count(), 0);
    state.fail = false; await page.getByRole('button', { name: '다시 조회' }).click();
    await page.locator('#print-area').getByText('AUDIT-EXPORT', { exact: true }).waitFor();
    state.order = null; await page.goto(`${base}/order/OTHER-BUYER/print`); await page.getByText('Order not found.', { exact: true }).waitFor();
    assert.equal(await page.locator('#print-area').count(), 0);
  } finally { await page.close(); }
});
