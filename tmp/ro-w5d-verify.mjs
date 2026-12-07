import { chromium } from 'playwright';
import { createSdSession, parseProductPage, BASE, waitForProductContent } from '../scripts/lib/sd-core.mjs';

const targets = [
  { welmes: 1123, sd: '5171239' },
  { welmes: 1140, sd: '5171655' },
  { welmes: 1138, sd: '5171333' },
  { welmes: 1139, sd: '5171332' },
  { welmes: 1109, sd: '5171321' },
];

const sd = await createSdSession(chromium);
for (const t of targets) {
  const url = `${BASE}/p/r/pd_p/${t.sd}/`;
  const page = sd.page();
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (String(page.url()).includes('login')) { await sd.ensure(); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); }
  await waitForProductContent(page).catch(() => {});
  const parsed = await parseProductPage(page, url);
  const seller = await page.evaluate(() => {
    const t = document.body.innerText;
    const m = t.match(/販売元[：:]\s*([^\n]{0,40})/);
    const notTrading = !!document.querySelector('.product-information-box.not-trading');
    const soldout = (t.match(/SOLD\s*OUT/g) || []).length;
    return { hansenmoto: m?.[1]?.trim() || '', notTrading, soldoutCount: soldout };
  });
  console.log(JSON.stringify({
    welmes: t.welmes, sd: t.sd, status: resp?.status(),
    name: parsed.name, dealerUrl: parsed.dealerUrl, ...seller,
    opts: parsed.setOptions?.map(o => `${o.id}/${o.unitsPerSet}pt=¥${o.sourcePrice}`),
  }));
  await page.waitForTimeout(800);
}
await sd.close();
process.exit(0);
