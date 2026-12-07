import { chromium } from 'playwright';
import fs from 'node:fs';
import { createSdSession, waitForProductContent, BASE } from '../scripts/lib/sd-core.mjs';

const OUT = '/private/var/folders/ss/4cz45k49001311wlv32tv37w0000gn/T/w4obs';
const targets = [
  { welmes: 1050, sd: '5171508' },
  { welmes: 1046, sd: '5171313' },
  { welmes: 1069, sd: '5171145' },
];

const sd = await createSdSession(chromium);
for (const t of targets) {
  const url = `${BASE}/p/r/pd_p/${t.sd}/`;
  const page = sd.page();
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (String(page.url()).includes('login')) { await sd.ensure(); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); }
  await waitForProductContent(page).catch(() => {});
  const info = await page.evaluate(() => {
    const tableEl = document.querySelector('table.set-list');
    const rows = [];
    if (tableEl) for (const tr of tableEl.querySelectorAll('tr')) {
      const t = tr.innerText.replace(/[ \t]+/g, ' ').trim();
      if (t) rows.push(t);
    }
    const seller = [...document.querySelectorAll('a[href*="/p/do/dpsl/"]')].map(a => a.innerText.trim()).filter(Boolean);
    const sellerCtx = [...document.querySelectorAll('a[href*="/p/do/dpsl/"]')].map(a => a.closest('tr,div,li')?.innerText?.replace(/\s+/g,' ').trim().slice(0,220) || '');
    const h1 = document.querySelector('h1')?.innerText?.replace(/\s+/g,' ').trim();
    const labels = {};
    for (const dt of document.querySelectorAll('.product-detail-infolist dt')) {
      const dd = dt.nextElementSibling;
      if (dd?.tagName === 'DD') labels[dt.innerText.trim()] = dd.innerText.replace(/\s+/g,' ').trim().slice(0, 300);
    }
    const notTrading = !!document.querySelector('.product-information-box.not-trading');
    const bodyText = (document.querySelector('.product-more-txt')?.innerText || '').replace(/\s+/g,' ').slice(0, 600);
    return { h1, rows, seller: [...new Set(seller)], sellerCtx: [...new Set(sellerCtx)].slice(0,6), labels, notTrading, bodyText };
  });
  const html = await page.content();
  fs.writeFileSync(`${OUT}/v1050-${t.welmes}-${t.sd}.html`, html);
  console.log(JSON.stringify({ welmes: t.welmes, sd: t.sd, status: resp?.status(), url: page.url(), ...info }, null, 1));
  console.log('=====');
}
await sd.close();
process.exit(0);
