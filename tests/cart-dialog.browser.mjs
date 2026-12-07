import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4212', fixtureOrigin = 'https://welmes-cart-fixture.supabase.co';
const product = { id: 1, name: 'Fixture product', nameEn: 'Fixture product', brand: 'Fixture', image: '/hero/hero-poster.jpg', wholesalePrice: 1000, stock: 10, status: 'active', setOptions: [] };
let server, browser;
before(async () => {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4212', '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, VITE_SUPABASE_URL: fixtureOrigin, VITE_SUPABASE_ANON_KEY: 'fixture-public-key', VITE_TRAFFIC_ANALYTICS_ENABLED: '0' },
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Vite startup timeout')), 15000);
    server.stdout.on('data', chunk => { if (String(chunk).includes(base)) { clearTimeout(timer); resolve(); } });
    server.on('exit', code => { clearTimeout(timer); reject(Error(`Vite exited ${code}`)); });
  });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill('SIGTERM'); });

async function setup(page, populated) {
  const calls = [];
  await page.addInitScript(() => localStorage.setItem('welmes-lang', 'en'));
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === base) {
      if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return route.continue();
    }
    if (url.origin !== fixtureOrigin) return route.abort();
    let body = [];
    if (url.pathname.includes('/rpc/quote_order')) {
      calls.push(request.postDataJSON());
      body = { subtotal: 2000, tax: 0, shipping_fee: 0, total: 2000, total_units: 2, tax_rate: 0, tax_mode: 'export_exempt', ship_to: null,
        lines: [{ product_id: 1, quantity: 2, unit_price: 1000, units: 2, line_total: 2000 }] };
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto(`${base}/buying-guide`);
  await page.waitForFunction(async () => !(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
  // Authentication and the cart are UI fixtures. No real account/API authorization is claimed.
  await page.evaluate(async ({ product, populated }) => {
    const { useStore } = await import('/src/store/useStore.ts');
    useStore.setState({ isAuthenticated: true, isAdmin: false,
      currentUser: { id: 'cart-fixture-member', email: 'buyer@example.test', companyName: 'Fixture', representative: 'Fixture Buyer', status: 'approved', isAdmin: false },
      cart: populated ? [{ product, quantity: 2 }] : [], cartLoading: false, cartError: false,
    });
  }, { product, populated });
  return calls;
}

for (const width of [390, 1440]) {
  for (const populated of [false, true]) {
    test(`cart dialog keyboard and focus lifecycle works at ${width}px with ${populated ? 'items' : 'empty cart'}`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      try {
        const calls = await setup(page, populated);
        const opener = page.getByRole('button', { name: 'Cart', exact: true });
        await opener.focus(); await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Cart', exact: true }); await dialog.waitFor();
        assert.equal(await dialog.getAttribute('aria-modal'), 'true');
        const close = dialog.getByRole('button', { name: 'Close', exact: true });
        await page.waitForFunction(() => document.querySelector('[role=dialog] button[aria-label=Close]') === document.activeElement);
        assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden');
        if (populated) {
          await dialog.getByText('¥2,000', { exact: true }).waitFor();
          assert.equal(calls.length, 1);
          assert.deepEqual(calls[0].p_items, [{ product_id: 1, quantity: 2, set_option_id: null }]);
          await page.keyboard.press('Shift+Tab');
          assert.equal(await dialog.getByRole('link', { name: 'Proceed to Checkout', exact: true }).evaluate(el => el === document.activeElement), true);
          await page.keyboard.press('Tab');
          assert.equal(await close.evaluate(el => el === document.activeElement), true);
          await page.screenshot({ path: `/tmp/welmes-cart-dialog-${width}.png`, fullPage: true });
        } else {
          await page.keyboard.press('Tab'); assert.equal(await close.evaluate(el => el === document.activeElement), true);
          await page.keyboard.press('Shift+Tab'); assert.equal(await close.evaluate(el => el === document.activeElement), true);
        }
        await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Cart');
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden');
        await page.keyboard.press('Enter'); await dialog.waitFor(); await dialog.getByRole('button', { name: 'Close', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' }); await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Cart');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
}

test('availability confirmation opens support with cart context without sending a message',async()=>{
 const page=await browser.newPage({viewport:{width:390,height:900}});const sent=[];
 try{
  await setup(page,true);
  await page.route('**/api/local-support*',route=>{if(route.request().method()==='POST')sent.push(route.request().postDataJSON());return route.fulfill({json:{rooms:[],messages:[],online:false}});});
  await page.getByRole('button',{name:'Cart',exact:true}).click();const cart=page.getByRole('dialog',{name:'Cart',exact:true});await cart.getByText('The displayed quantity alone does not confirm physical stock, supplier allocation or dispatch timing. Check with WELMES before ordering.',{exact:true}).waitFor();
  await cart.getByRole('button',{name:'Confirm availability',exact:true}).click();await cart.waitFor({state:'hidden'});
  const context=await page.evaluate(async()=>{const {useBuyerSupport}=await import('/src/lib/buyerSupport.ts');return {open:useBuyerSupport.getState().open,context:useBuyerSupport.getState().context};});
  assert.equal(context.open,true);assert.equal(context.context.items[0].id,1);assert.equal(context.context.items[0].quantity,2);assert.deepEqual(sent,[]);
 }finally{await page.close();}
});

test('browser preferences discard legacy cart snapshots and keep the server cart in memory', async () => {
  const page = await browser.newPage();
  try {
    await setup(page, true);
    const snapshot = await page.evaluate(async () => {
      const { useStore } = await import('/src/store/useStore.ts');
      const saved = () => JSON.parse(localStorage.getItem('welmes-store'));
      const serverCart = useStore.getState().cart;
      const persistedWhileSignedIn = saved().state;
      localStorage.setItem('welmes-store', JSON.stringify({ version: 0, state: {
        cart: [{ ...serverCart[0], quantity: 99 }], selectedCurrency: 'USD', wishlistOwner: 'previous-member',
      } }));
      await useStore.persist.rehydrate();
      const migrated = saved().state;
      const quantity = useStore.getState().cart[0]?.quantity;
      localStorage.setItem('welmes-store', JSON.stringify({ version: 0, state: { selectedCurrency: 'obsolete' } }));
      await useStore.persist.rehydrate();
      return { persistedWhileSignedIn, migrated, quantity, currency: useStore.getState().selectedCurrency };
    });
    assert.deepEqual(snapshot.persistedWhileSignedIn, { selectedCurrency: 'JPY' });
    assert.deepEqual(snapshot.migrated, { selectedCurrency: 'USD' });
    assert.equal(snapshot.quantity, 2);
    assert.equal(snapshot.currency, 'JPY');
  } finally { await page.close(); }
});
