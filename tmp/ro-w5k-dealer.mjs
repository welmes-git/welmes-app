import { chromium } from 'playwright';
import { createSdSession, BASE, waitForProductContent } from '../scripts/lib/sd-core.mjs';

// 브랜드가 다른 price_up 상품 표본으로 판매원(업체) 분포 확인
const sample = [
  { id: 1041, sd: '5101703' },   // コーセーコスメポート(소프티모)
  { id: 1043, sd: null },        // ヘンケル(사이오스) - sd 미확인, 건너뜀
];

const targets = [
  { id: 1041, sd: '5101703' },
  { id: 1059, sd: '5171315' },
  { id: 1066, sd: '5171130' },
  { id: 1049, sd: null },
];

const sd = await createSdSession(chromium);
for (const t of targets.filter(x => x.sd)) {
  const url = `${BASE}/p/r/pd_p/${t.sd}/`;
  const page = sd.page();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (String(page.url()).includes('login')) { await sd.ensure(); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); }
  await waitForProductContent(page).catch(() => {});
  const info = await page.evaluate(() => {
    const links = [...document.querySelectorAll('a[href*="/p/do/dpsl/"]')].map(a => a.innerText.trim()).filter(Boolean);
    const deal = links.find(t => !/コメント|企業情報|すべての応援|商品一覧/.test(t) && !/^[\d,]+件/.test(t));
    const h1 = document.querySelector('h1')?.innerText?.replace(/\s+/g, ' ').trim();
    return { h1, dealer: deal || '', dpsl: (document.querySelector('a[href*="/p/do/dpsl/"]')?.href || '').match(/dpsl\/(\d+)/)?.[1] || '' };
  });
  console.log(JSON.stringify({ welmes: t.id, sd: t.sd, ...info }));
  await page.waitForTimeout(700);
}
await sd.close();
process.exit(0);
