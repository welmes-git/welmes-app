import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const port = 4197;
let child;

test.before(async () => {
  child = spawn(process.execPath, ['server/preview.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port), PUBLIC_SITE_URL: `http://127.0.0.1:${port}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SSR preview startup timed out')), 10_000);
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('WELMES SSR preview')) { clearTimeout(timer); resolve(); }
    });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`SSR preview exited ${code}`)); });
  });
});

test.after(() => child?.kill('SIGTERM'));

const origin = `http://127.0.0.1:${port}`;
const slug = 'biore-uv-aqua-rich-watery-essence-spf50-pa-70g-167';
const bioreBrandPath = '/brands/' + encodeURIComponent('ビオレ');

test('canonical product URL returns complete server HTML without private price fields', async () => {
  const response = await fetch(`${origin}/products/167/${slug}`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1[^>]*>/);
  assert.match(html, /Biore UV Aqua Rich Watery Essence/);
  assert.match(html, /<title>Biore UV Aqua Rich/);
  assert.match(html, new RegExp(`<link rel="canonical" href="${origin}/products/167/${slug}">`));
  assert.match(html, /property="og:title"/);
  assert.match(html, /type="application\/ld\+json"/);
  assert.match(html, /Biore UV Aqua Rich Watery Essence in a 70g format/);
  assert.doesNotMatch(html, /wholesalePrice|originalPrice|setOptions|"offers"|"price"/i);
});

test('legacy and incorrect slug routes return permanent canonical redirects', async () => {
  for (const url of [`${origin}/product/167`, `${origin}/products/167/wrong`]) {
    const response = await fetch(url, { redirect: 'manual' });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), `${origin}/products/167/${slug}`);
  }
});

test('unknown product returns a real HTTP 404 with noindex', async () => {
  const response = await fetch(`${origin}/products/999/missing`, { redirect: 'manual' });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /noindex,nofollow/);
});


test('inactive review-required product is rendered noindex and excluded from sitemap', async () => {
  const response = await fetch(`${origin}/products/168/biore-pending-product-50ml-168`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
  assert.doesNotMatch(sitemap, /products\/168/);
});
test('sitemap and robots expose only canonical crawl routes', async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  const xml = await sitemap.text();
  assert.match(xml, new RegExp(`${origin}/products/167/${slug}`));
  assert.doesNotMatch(xml, /\/product\/167/);

  const robots = await fetch(`${origin}/robots.txt`);
  assert.equal(robots.status, 200);
  const text = await robots.text();
  assert.match(text, /Disallow: \/admin/);
  assert.match(text, new RegExp(`Sitemap: ${origin}/sitemap-index.xml`));
});

test('home, brand directory, brand shop and buying guide expose useful content without JavaScript', async () => {
  for (const path of ['/', '/brands', '/brands/Biore', '/brands/smily-method', '/buying-guide', '/partners']) {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.match(html, /<h1\b/, path);
    assert.doesNotMatch(html, /Switched to client rendering|The server did not finish this Suspense boundary/, path);
    assert.match(html, /window\.__WELMES_SSR_CATALOG__=/);
    assert.match(html, /application\/ld\+json/);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.doesNotMatch(html, /wholesalePrice|originalPrice|setOptions|"offers"/);
    assert.doesNotMatch(html, /1544-1234|Teheran-ro|WELMES Tower/);
    if (path === '/') assert.match(html, /Biore UV Aqua Rich Watery Essence/);
    if (path === '/partners') {
      assert.match(html, /<h1[^>]*>WELMES Partners — applications and information<\/h1>/);
      assert.match(html, /Planned eligible purchase rate · not earning yet/);
      assert.doesNotMatch(html, /Earn 1% lifetime commission|Apply to promote eligible WELMES products/);
    }
    if (path === '/brands') assert.ok(html.includes(`href="${bioreBrandPath}"`));
    if (path === '/buying-guide') assert.match(html, /FAQPage/);
  }
});

test('static landing pages are in the sitemap and missing brands return real 404s', async () => {
  const xml = await (await fetch(origin + '/sitemap.xml')).text();
  for (const path of ['/brands', '/buying-guide', '/partners', bioreBrandPath, '/brands/smily-method', '/wholesale', '/wholesale/skincare']) assert.ok(xml.includes(`<loc>${origin}${path}</loc>`),path);
  assert.doesNotMatch(xml, /<loc>[^<]*\/brands\/sun-flore/);
  for (const path of ['/brands/missing-brand', '/no-such-page']) assert.equal((await fetch(origin + path)).status, 404);
});

test('llms is a text resource, and account pages are explicitly excluded from indexing', async () => {
  const res = await fetch(origin + '/llms.txt');
  assert.match(res.headers.get('content-type'), /text\/plain/);
  assert.match(await res.text(), /approved business account/);
  const account = await fetch(origin + '/account');
  assert.match(account.headers.get('x-robots-tag'), /noindex/);
});


test('localized pages are rendered in their URL language, preserve English aliases and cache by URL',async()=>{
 for(const [language,word] of [['ko','일본'],['ja','日本'],['vi','Nhật'],['th','ญี่ปุ่น'],['id','Jepang']]){
  const r=await fetch(`${origin}/${language}/buying-guide`);assert.equal(r.status,200);const html=await r.text();assert.match(html,new RegExp(`<html lang="${language}"`));assert.ok(html.includes(word));assert.ok(html.includes(`rel="canonical" href="${origin}/${language}/buying-guide"`));assert.match(html,/hreflang="x-default"/);assert.match(html,new RegExp(`href="/${language}/brands"`));
 }
 const english=await fetch(`${origin}/en/buying-guide?ref=test`,{redirect:'manual'});assert.equal(english.status,301);assert.equal(english.headers.get('location'),`${origin}/buying-guide?ref=test`);
 const privatePage=await fetch(`${origin}/ko/account`);assert.match(privatePage.headers.get('cache-control'),/no-store/);assert.match(privatePage.headers.get('x-robots-tag'),/noindex/);
 const unready=await fetch(`${origin}/ko/products/167/${slug}`);assert.match(await unready.text(),/name="robots" content="noindex,nofollow"/);
});
test('language sitemap index and language-only files expose translated landings and omit incomplete products',async()=>{
 const index=await(await fetch(`${origin}/sitemap-index.xml`)).text();assert.match(index,/sitemapindex/);assert.match(index,/sitemaps\/ko.xml/);
 const ko=await(await fetch(`${origin}/sitemaps/ko.xml`)).text();assert.match(ko,/ko\/buying-guide/);assert.doesNotMatch(ko,/<loc>[^<]*products\/167/);assert.match(ko,/hreflang="en"/);
});

test('concurrent locale renders do not leak another request language into shared SSR state',async()=>{
 const languages=['ko','ja','fr','de','vi','th','id','ru','zh','es','zh-TW','fil'];const pages=await Promise.all(languages.map(async language=>{const r=await fetch(`${origin}/${language}/buying-guide`);assert.equal(r.status,200);return r.text();}));
 pages.forEach((html,i)=>{const dictionary=JSON.parse(readFileSync(new URL(`../src/locales/${languages[i]}/translation.json`,import.meta.url)));assert.ok(html.includes(dictionary.footer.tagline),`SSR body language: ${languages[i]}`);assert.ok(html.includes(`<html lang="${languages[i]}"`));assert.ok(html.includes(`rel="canonical" href="${origin}/${languages[i]}/buying-guide"`));});const en=await(await fetch(`${origin}/buying-guide`)).text();assert.match(en,/<html lang="en"/);
});


test('unknown localized pages and products return real 404 with matching language and recovery destinations',async()=>{
 for(const locale of ['en','ko','zh-TW','fil'])for(const route of ['/no-such-page','/products/999/missing']){
  const path=(locale==='en'?'':'/'+locale)+route;const r=await fetch(origin+path);assert.equal(r.status,404);assert.match(r.headers.get('x-robots-tag'),/noindex/);const body=await r.text();assert.ok(body.includes(`<html lang="${locale}"`));const prefix=locale==='en'?'':'/'+locale;assert.ok(body.includes(`href="${prefix}/products"`));assert.ok(body.includes(`href="${prefix||'/'}"`));
 }
});


test('buyer and admin quotation and trade-document routes survive direct navigation as private SPA shells',async()=>{
 for(const route of ['/quotations','/trade-documents','/admin/quotations','/admin/trade-documents','/admin/operations','/admin/supply-evidence','/admin/commerce-metrics','/admin/product-reviews','/admin/fulfilments','/supply-availability','/product-reviews','/fulfilments','/partners/apply','/partners/dashboard','/partners/products','/partners/links','/partners/earnings','/partners/analytics','/partners/payouts','/partners/resources','/ko/partners/dashboard','/ko/fulfilments','/ko/quotations','/fil/trade-documents']){
  const r=await fetch(origin+route);assert.equal(r.status,200,route);assert.match(r.headers.get('cache-control'),/private, no-store/);assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.match(await r.text(),/id="root"/);
 }
});

test('Google OAuth callback is served as a private no-store route shell',async()=>{
 const r=await fetch(`${origin}/auth/callback?code=synthetic`);
 assert.equal(r.status,200);
 assert.match(r.headers.get('cache-control'),/private, no-store/);
 assert.match(r.headers.get('x-robots-tag'),/noindex/);
 assert.match(await r.text(),/id="root"/);
});
