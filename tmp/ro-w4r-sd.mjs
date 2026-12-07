import fs from 'node:fs';
import { chromium } from 'playwright';
import { createSdSession, parseProductPage, BASE, loadEnvFiles, waitForProductContent } from '../scripts/lib/sd-core.mjs';

process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();

const out = '/private/var/folders/ss/4cz45k49001311wlv32tv37w0000gn/T/w4obs';
const targets = [
  { id: 1050, sd: '5171508' },
  { id: 1046, sd: '5171313' },
  { id: 1069, sd: '5171145' },
  { id: 1045, sd: '5171368' },
];

const sd = await createSdSession(chromium);
const page = sd.page();

for (const t of targets) {
  const url = `${BASE}/p/r/pd_p/${t.sd}/`;
  let status = null;
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    status = resp?.status();
    await waitForProductContent(page);
  } catch (e) {
    console.log(`!! ${t.id} goto failed: ${e.message}`);
    continue;
  }
  const html = await page.content();
  fs.writeFileSync(`${out}/c-${t.sd}.html`, html);
  const info = await page.evaluate(() => {
    const txt = document.body.innerText;
    const grab = (re) => (txt.match(re) || [''])[0].replace(/\s+/g, ' ').trim();
    const dl = [...document.querySelectorAll('.product-detail-infolist dt')].map(dt => {
      const dd = dt.nextElementSibling;
      return [dt.innerText.trim(), dd ? dd.innerText.trim().replace(/\s+/g, ' ') : ''];
    });
    const pick = (label) => dl.find(([k]) => k.replace(/\s+/g, '') === label)?.[1] || '';
    const tableEl = document.querySelector('table.set-list');
    return {
      h1: document.querySelector('h1')?.innerText?.replace(/\s+/g, ' ').trim() || '',
      dealer: pick('販売元') || pick('出荷元'),
      maker: pick('メーカー') || pick('ブランド'),
      joto: pick('参考上代'),
      dlAll: dl.filter(([k]) => /販売|メーカー|上代|発送|ロット|入数|規格|JAN|品番|改定/.test(k)),
      tableText: tableEl ? tableEl.innerText.replace(/[ \t]+/g, ' ').trim().slice(0, 900) : '',
      revNotice: grab(/価格改定[\s\S]{0,240}/),
      ended: /掲載終了|現在、この商品は販売しておりません/.test(txt),
    };
  });
  let parsed = null;
  try {
    parsed = await parseProductPage(page, url);
  } catch (e) { parsed = { error: e.message }; }
  console.log(JSON.stringify({
    welmes: t.id, sd: t.sd, status, ...info,
    parsed: parsed?.setOptions ? {
      name: parsed.name,
      dealerUrl: parsed.dealerUrl,
      opts: parsed.setOptions.map(o => ({ id: o.id, sourcePrice: o.sourcePrice, units: o.unitsPerSet, ws: o.wholesalePrice })),
    } : parsed,
  }, null, 1));
  console.log('=====');
  await page.waitForTimeout(900);
}
await sd.close();
