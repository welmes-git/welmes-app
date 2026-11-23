#!/usr/bin/env node
// Read-only local fixture measurements: no external request is forwarded.
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
const phase = process.argv[2] || 'after';
if (!['before','after'].includes(phase)) throw Error('Expected before or after');
// Keep separate follow-up baselines without replacing a previous audit's evidence.
const outputDir = process.argv[3] || 'docs/audit/evidence';
await fs.mkdir(outputDir, { recursive:true });
const origin = 'http://127.0.0.1:4219';
const server = spawn(process.execPath, ['server/preview.mjs'], { env: { ...process.env, PORT: '4219', SSR_LIVE_CATALOG: '0', PUBLIC_SITE_URL: origin, SUPABASE_URL: '', VITE_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', TRAFFIC_ANALYTICS_ENABLED: '0' }, stdio: ['ignore','pipe','pipe'] });
let browser;
const measurements = [];
try {
  await new Promise((resolve,reject) => { const timeout = setTimeout(()=>reject(Error('Server startup timeout')),10000); server.stdout.on('data', bytes => { if (String(bytes).includes('WELMES SSR preview')) { clearTimeout(timeout); resolve(); } }); server.on('error',reject); });
  browser = await chromium.launch();
  for (const profile of ['desktop','slow-mobile']) for (const route of ['/', '/ko/buying-guide']) {
    const context = await browser.newContext({ viewport: profile === 'desktop' ? { width:1440,height:900 } : { width:390,height:844 }, reducedMotion:'reduce' });
    const page = await context.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && /hydration|Minified React error/i.test(message.text())) errors.push(message.text()); });
    await context.route('**/*', request => {
      const url = new URL(request.request().url());
      if (url.origin === origin && !url.pathname.startsWith('/api/')) return request.continue();
      if (url.pathname === '/api/fx') return request.fulfill({ json: { rates:{JPY:1},asOf:null } });
      if (url.pathname === '/api/locale') return request.fulfill({ json: { country:null } });
      if (url.hostname.endsWith('.supabase.co') || url.port === '54321') return request.fulfill({json:url.pathname.includes('catalog_facets')?{total:0,brands:[],categories:[],price_min:0,price_max:0}:url.pathname.includes('catalog_list')?{items:[],total:0}:[]});
      return request.abort();
    });
    await page.addInitScript(() => { window.__localeVitals = {lcpMs:null, clsObserved:0}; new PerformanceObserver(list => { for (const e of list.getEntries()) window.__localeVitals.lcpMs=e.startTime; }).observe({type:'largest-contentful-paint',buffered:true}); new PerformanceObserver(list => { for (const e of list.getEntries()) if(!e.hadRecentInput)window.__localeVitals.clsObserved+=e.value; }).observe({type:'layout-shift',buffered:true}); });
    if (profile === 'slow-mobile') { const cdp=await context.newCDPSession(page); await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750}); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4}); }
    const response = await page.goto(origin+route,{waitUntil:'networkidle',timeout:45000});
    assert.equal(response.status(),200); await page.locator('h1').first().waitFor();
    const result = await page.evaluate(() => { const n=performance.getEntriesByType('navigation')[0]; return {...window.__localeVitals,language:document.documentElement.lang,domContentLoadedMs:n.domContentLoadedEventEnd,js:performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname.endsWith('.js')).map(e=>({path:new URL(e.name).pathname,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize,durationMs:e.duration}))}; });
    assert.deepEqual(errors,[]);measurements.push({profile,route,...result,errors});
    await context.close();
  }
  const output = { measuredAt:new Date().toISOString(),phase,scope:'Local fixture only; cold browser context per page; external network blocked; LCP candidate and unwindowed shift observations, not field CWV. Slow profile 150ms latency / 1.6Mbps down / .75Mbps up / 4x CPU. No INP or country network measurement.', measurements };
  await fs.writeFile(path.join(outputDir, `locale-performance-${phase}.json`),JSON.stringify(output,null,2));
  const html = await fs.readFile('dist/client/index.html','utf8');
  const initialFiles = [...html.matchAll(/(?:src|href)="\/assets\/([^"?]+\.js)"/g)].map(match=>match[1]);
  const assets = [];
  for (const name of (await fs.readdir('dist/client/assets')).filter(name=>name.endsWith('.js'))) {
    const bytes=await fs.readFile('dist/client/assets/'+name);
    assets.push({name,bytes:bytes.length,gzipBytes:gzipSync(bytes).length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  await fs.writeFile(path.join(outputDir, `locale-bundles-${phase}.json`),JSON.stringify({measuredAt:output.measuredAt,scope:'Built client files; initial is the HTML entry/modulepreload set, excludes selected locale dynamic imports; gzip is a size estimate, not preview transport encoding.',initialFiles,initial:assets.filter(asset=>initialFiles.includes(asset.name)),totalBytes:assets.reduce((total,asset)=>total+asset.bytes,0),assets},null,2));
  console.log(JSON.stringify(output,null,2));
} finally { await browser?.close();server.kill('SIGTERM'); }
