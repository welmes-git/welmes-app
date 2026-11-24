// scripts/lib/sd-core.mjs
/**
 * Superdelivery 스크립트 공용 코어 — sd-import.mjs / sd-monitor.mjs 가 공유한다.
 * - .env 로딩, Supabase 클라이언트, Turnstile 로그인 세션(headful 1회 → headless 재사용)
 * - 상품 페이지 파싱(parseProductPage): 세트 가격·재고·이미지·breadcrumb
 * - 카테고리 매핑(관리자 화면 19그룹 라벨), 상품명 기반 브랜드 추론, 업체 브랜드 목록 로드
 * 순수 로직/유틸만 두고 CLI 플로우와 Supabase 쓰기는 각 스크립트가 담당한다.
 */
import fs from 'node:fs';
import { enqueueEnrichmentForProduct } from './product-name-enrichment.mjs';
import { enqueueTranslationForProduct } from './product-description-i18n.mjs';

// ── 설정 ─────────────────────────────────────────────────────────────
/**
 * WELMES 판매가 = 卸単価(税抜) × MARGIN
 *
 * 상수를 올릴 때는 sd-monitor 스케줄을 먼저 멈출 것. 모니터는 Superdelivery 가격
 * 변동을 감지하면 `round(卸単価 × MARGIN)` 으로 해당 상품만 갱신하므로, 실행 중에
 * 상수가 바뀌면 모니터가 건드린 상품만 새 마진이 되어 카탈로그가 갈린다. 실제로
 * 그렇게 78 개가 1.25, 110 개가 1.1 로 갈렸고, sd_wholesale_price 를 수집해
 * 되돌렸다. 마진 변경 절차: 모니터 정지 → collect:cost → 상수 변경 → reprice →
 * 모니터 재개.
 *
 * 왜 1.25 인가: 卸単価 는 税抜 이고 결제 시 10% 소비세가 더해진다. 그 소비세는 수출
 * 매출에 대해 환급받지만 환급은 지출을 되돌리는 것이라 이익이 아니다. 즉 1.1 은
 * 원가 대비 10% — 매출 대비 9.1% 이고, PayPal 해외 수수료만으로 대부분이 사라진다.
 * 1.25 는 매출 대비 20%. 기존에 체크아웃에서 세금 명목으로 10% 를 더 받아 실질
 * 1.21 로 청구하고 있었으므로 바이어 체감 인상폭은 약 3% 에 그친다.
 */
export const MARGIN = 1.25;
export const ORIGINAL_FALLBACK = 1.5;  // 参考上代(정가)가 오픈프라이스일 때: 単価 × 1.5
export const DEFAULT_STOCK = 50;       // 재고 표기가 '有り'일 때의 기본값
export const DELAY_MS = 700;           // 페이지 간 예의 지연
export const BASE = 'https://www.superdelivery.com';
export const SESSION_FILE = 'scripts/.sd-session.json';

// .env.local(비밀번호, git 제외) → .env(공개 VITE_ 값) 순으로 로드. 먼저 읽힌 값이 우선
export function loadEnvFiles() {
  for (const file of ['.env.local', '.env']) {
    if (!fs.existsSync(file)) continue;
    for (const rawLine of fs.readFileSync(file, 'utf8').split('\n')) {
      const line = rawLine.replace(/\r$/, '');
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!m || process.env[m[1]]) continue;
      // dotenv's common single/double-quoted form, without trying to interpret
      // escapes (credentials must be passed byte-for-byte).
      const value = m[2].trim();
      process.env[m[1]] = (/^(["']).*\1$/.test(value)) ? value.slice(1, -1) : value;
    }
  }
}

// supabase-js는 기본 fetch에 타임아웃이 없어 네트워크 이상 시 무한 대기 → 45초 타임아웃 적용
export function createSupabase(createClient) {
  const sbFetch = (url, opts) => fetch(url, { ...opts, signal: AbortSignal.timeout(45_000) });
  return createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, { global: { fetch: sbFetch } });
}

// ── 카테고리 매핑 (상품명·장르·설명 → 관리자 화면 19그룹 라벨) ─────────
// 라벨은 src/config/categoryMenu.ts + src/locales/en/translation.json 의
// group/sub label 과 정확히 일치시킨다 — 어긋나면 관리자 편집 시 값이 리셋된다.
export const ADMIN_CATS = {
  skincare: 'Skincare', maskPack: 'Mask Pack', cleansing: 'Cleansing', sunCare: 'Sun Care',
  makeup: 'Makeup', beautyTools: 'Beauty Tools', dermoCosmetic: 'Derma Cosmetics', nail: 'Nail',
  hairCare: 'Hair Care', bodyCare: 'Body Care', fragrance: 'Fragrance', healthFood: 'Health Food',
  food: 'Food', healthGoods: 'Health · Wellness Goods', oralCare: 'Oral Care',
  hygiene: 'Hygiene Goods', fashion: 'Fashion', homeLiving: 'Home Living · Appliances', hobby: 'Hobby · Fancy',
};
// [그룹키, 서브키(선택), 키워드] — 구체적인 것부터 검사 (순서 = 우선순위)
export const CATEGORY_RULES = [
  ['fragrance', 'perfume',      /香水|フレグランス|オードトワレ|オードパフューム|パフューム/],
  ['fragrance', 'homeFragrance', /ルームフレグランス|アロマ|芳香剤|リードディフューザー|お香/],
  ['sunCare',   'sunCream',     /日焼け止め|UVカット|サンスクリーン|サンクリーム|日焼け/],
  ['sunCare',   'sunStick',     /サンスティック|スティックUV/],
  ['sunCare',   'sunSpray',     /サンスプレー|スプレーUV/],
  ['oralCare',  'toothpaste',   /歯磨き|ハミガキ|歯磨き粉|トゥースペースト/],
  ['oralCare',  'toothbrush',   /歯ブラシ|電動歯ブラシ|トゥースブラシ/],
  ['oralCare',  'afterOralCare', /マウスウォッシュ|デンタルリンス|洗口液/],
  ['nail',      'gelNail',      /ジェルネイル|ジェルマニキュア/],
  ['nail',      'basicNail',    /ネイル|マニキュア/],
  ['makeup',    'lipMakeup',    /口紅|リップスティック|リップグロス|リップクリーム(?=.*(色|カラー))/],
  ['makeup',    'eyeMakeup',    /アイシャドウ|アイライナー|マスカラ|アイブロウ|眉ペン|眉マスカラ/],
  ['makeup',    'baseMakeup',   /ファンデーション|ファンデ|コンシーラー|チーク|ベースメイク|プレイメイク|フェイスパウダー/],
  ['maskPack',  'sheetMask',    /シートマスク|フェイスマスク/],
  ['maskPack',  'facialPack',   /フェイスパック|パック(?=.*(化粧|スキン|保湿))/],
  ['cleansing', 'lipEyeRemover', /ポイントメイク落とし|リップアイリムーバー/],
  ['cleansing', 'foamGel',      /クレンジング|洗顔|メイク落とし/],
  ['skincare',  'serum',        /美容液|エッセンス|セラム|アンプル|ビューティーエッセンス/],
  ['skincare',  'toner',        /化粧水|スキンローション|フェイストナー/],
  ['skincare',  'lotion',       /乳液|エミュレション|ミスト/],
  ['skincare',  'cream',        /クリーム|オールインワン(?=.*ゲル)|ゲル(?=.*保湿)/],
  ['hairCare',  'scalpCare',    /スカルプ|頭皮/],
  ['hairCare',  'shampoo',      /シャンプー|スキャラー/],
  ['hairCare',  'hairColor',    /ヘアカラー|カラートリートメント|ヘアマニキュア|ヘアパーマ/],
  ['hairCare',  'hairEssence',  /ヘアオイル|ヘアエッセンス|ヘアミルク|ヘアワックス|ヘアバーム/],
  ['hairCare',  'treatment',    /ヘアトリートメント|コンディショナー|リンス|ヘアパック|リペア(?=.*シャンプー)/],
  ['beautyTools','faceTools',   /美顔器|美容機器|フェイスローラー|マッサージ器(?=.*顔)/],
  ['beautyTools','hairBodyTools', /ドライヤー|ヘアアイロン|シェーバー|脱毛器|ヘアブラシ|マッサージ器/],
  ['bodyCare',  'handCare',     /ハンドクリーム|ハンドミルク|ハンドセラム/],
  ['bodyCare',  'footCare',     /フットクリーム|フットケア|かかと(?=.*クリーム)/],
  ['bodyCare',  'deodorant',    /デオドラント|制汗剤|デオドラントスティック/],
  ['bodyCare',  'bodyLotion',   /ボディローション|ボディクリーム|ボディミルク|ボディオイル|ボディソープ|ボディシャンプー/],
  ['bodyCare',  'showerBath',   /入浴剤|バスソルト|バスオイル|入浴|バス(?=.*塩|.*錠)/],
  ['bodyCare',  'showerBath',   /石鹸|せっけん|ソープ(?=.*ボディ|.*洗顔)/],
  ['healthFood','vitamin',      /ビタミン|マルチビタミン/],
  ['healthFood','probiotics',   /乳酸菌|プロバイオティクス|ビフィズス菌|善玉菌|プロテイン(?=.*菌)/],
  ['healthFood','supplement',   /サプリ|サプリメント|プロテイン|酵素|コラーゲン|プラセンタ|DHA|EPA|鉄分|カルシウム|マグネシウム|亜鉛|アミノ酸|BCAA|HMB|青汁|スムージー(?=.*粉)/],
  ['healthFood','innerBeauty',  /ダイエット|インナービューティー|痩身/],
  ['food',      'snacks',       /菓子|チョコレート|スイーツ|クッキー|ビスケット|キャンディ|グミ|マシュマロ|煎餅|あられ/],
  ['food',      'drinks',       /コーヒー|紅茶|緑茶|抹茶|麦茶|ドリンク|飲料|ジュース|炭酸水|ミネラルウォーター|水(?=.*mm)/],
  ['healthGoods','massageSupport', /マッサージ(?=.*器|.*ジェル)|サポーター|テーピング/],
  ['hygiene',   'testKit',     /検査キット|テストキット|体温計|血圧計/],
  ['healthGoods','patchCare',   /絆創膏|キズパワーパッド|リペアテープ|湿布/],
  ['hygiene',   'tissuePaper',  /ティッシュ|トイレットペーパー|ウェットティッシュ|ペーパータオル|キッチンペーパー/],
  ['hygiene',   'diapers',      /おむつ|紙おむつ|パッド(?=.*失禁)/],
  ['homeLiving','cleaning',     /洗剤|柔軟剤|柔軟仕上げ剤|漂白剤|カビ取り|トイレ用クリーナー|クリーナー(?=.*洗浄)/],
  ['homeLiving','appliances',   /家電|エアコン|空気清浄機|加湿器|除湿器|炊飯器|電子レンジ|オーブン|電気ポット|空清|サーキュレーター/],
  ['homeLiving','kitchen',      /キッチン|食器|フライパン|鍋(?=.*調理)|保存容器|ラップ|ホイル/],
  ['homeLiving','interior',     /インテリア|家具|照明|ライト|ランプ|電球/],
  ['bodyCare',  'babyMom',      /ベビー|マタニティ|おしりふき/],
  ['homeLiving','babyGoods',    /キッズ/],
  ['fashion',   'fashionAccessories', /バッグ|財布|帽子|ベルト|マフラー|手袋|サングラス(?=.*ファッション)/],
  ['fashion',   'underwear',    /下着|アンダーウェア|ブラジャー(?=.*补正)/],
  ['fashion',   null,           /アパレル|レディース(?=.*服)|ワンピース|シャツ|パンツ|スカート|靴|シューズ/],
  ['hobby',     'characterGoods', /キャラクター|フィギュア/],
  ['hobby',     'stationery',   /文具|ステーショナリー|ノート|ペン(?=.*筆記)|アルバム/],
];
// 서브 라벨도 관리자 화면(en translation.json categoryMenu.*)과 정확히 일치
export const ADMIN_SUBS = {
  perfume: 'Perfume', homeFragrance: 'Home Fragrance', sunCream: 'Sun Cream', sunStick: 'Sun Stick',
  sunSpray: 'Sun Spray · Patch', toothpaste: 'Toothpaste', toothbrush: 'Toothbrushes',
  afterOralCare: 'Mouthwash · After Care', gelNail: 'Gel Nail', basicNail: 'Nail Polish',
  lipMakeup: 'Lip Makeup', eyeMakeup: 'Eye Makeup', baseMakeup: 'Base Makeup',
  sheetMask: 'Sheet Masks', facialPack: 'Facial Packs', lipEyeRemover: 'Lip & Eye Remover',
  foamGel: 'Foam · Gel', serum: 'Essence · Serum · Ampoule', toner: 'Toner', lotion: 'Lotion',
  cream: 'Cream', scalpCare: 'Scalp Care', shampoo: 'Shampoo · Scaler', hairColor: 'Hair Color · Perm',
  hairEssence: 'Hair Essence', treatment: 'Treatment · Pack', faceTools: 'Face Tools',
  hairBodyTools: 'Hair · Body Tools', handCare: 'Hand Care', footCare: 'Foot Care',
  deodorant: 'Deodorant', bodyLotion: 'Body Lotion · Cream', showerBath: 'Shower · Bath', babyMom: 'Baby · Maternity',
  vitamin: 'Vitamins', probiotics: 'Probiotics', supplement: 'Supplements',
  innerBeauty: 'Slimming · Inner Beauty', massageSupport: 'Massage · Supports',
  snacks: 'Snacks · Chocolate · Dessert', drinks: 'Water · Drinks · Coffee',
  testKit: 'Test Kits', patchCare: 'Patches · Spot Care', tissuePaper: 'Tissue · Paper',
  diapers: 'Diapers', cleaning: 'Detergent · Cleaning', appliances: 'Appliances',
  kitchen: 'Kitchen', interior: 'Interior', babyGoods: 'Baby · Kids Goods',
  fashionAccessories: 'Fashion Accessories', underwear: 'Underwear',
  characterGoods: 'Character Goods', stationery: 'Fancy · Stationery',
};

export const mapCategory = (text) => {
  for (const [group, sub, re] of CATEGORY_RULES) {
    if (re.test(text)) return { category: ADMIN_CATS[group], subcategory: sub ? ADMIN_SUBS[sub] : undefined };
  }
  return null;
};

// ── 브랜드 추론 (상품명 기반) ────────────────────────────────────────
// 일본 상품명은 「브랜드명 + 상품명」 구성이 대부분이라 상품명 안에 브랜드명이 포함된다.
// 긴 이름 우선 매칭 (「ロート製薬」을 「ロート」보다 먼저 잡도록), 표기 여유는
// 정규화(전각→반각·대소문자·카타카나→히라가나·공백 제거)로 흡수한다.
// brand 컬럼은 free text라 DB에 없던 신규 브랜드도 그대로 insert 되고
// 관리자 대시보드 브랜드 추천 목록(datalist)에 자동 반영된다.
const normalizeForMatch = (s) => s
  .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .toLowerCase()
  .replace(/[\u30A1-\u30F4]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[\s\u3000]+/g, '');

export function inferBrandFromName(name, brands) {
  if (!name || !Array.isArray(brands)) return '';
  const n = normalizeForMatch(name);
  let best = '';
  for (const b of brands) {
    if (!b || b.trim().length < 2) continue;
    if (n.includes(normalizeForMatch(b)) && b.length > best.length) best = b;
  }
  return best;
}

// ── Playwright 세션 ──────────────────────────────────────────────────

/** Turnstile 자동 로그인. 세션 만료 시에만 호출 — headful 창이 뜬다. 챌린지로 폼이 늦게 뜰 수 있어 3회 재시도. */
async function loginHeadful(chromium) {
  console.log('🔑 세션 만료 — 로그인 브라우저를 띄웁니다 (Turnstile 자동 처리, 최대 90초)...');
  for (let attempt = 1; attempt <= 3; attempt++) {
    const browser = await chromium.launch({ headless: false });
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
      await page.goto(`${BASE}/p/do/clickMemberLogin`, { waitUntil: 'domcontentloaded' });
      // Turnstile 챌린지가 폼 앞을 가로막을 수 있다 — 폼이 뜰 때까지 기다린다
      await page.waitForSelector('input[name="identification"]', { timeout: 45_000 });
      await page.fill('input[name="identification"]', process.env.SD_EMAIL);
      await page.fill('input[name="password"]', process.env.SD_PASSWORD);
      await page.click('.turnstile-form input[type="submit"]');
      // turnstile_manager.js: 검증 완료 or 최대 10초 후 자동 제출. 간혹 체크박스가 뜨면 클릭 시도.
      try {
        await page.waitForURL(u => !String(u).includes('clickMemberLogin') && !String(u).includes('login.do'), { timeout: 90_000 });
      } catch {
        try { await page.frameLocator('.cf-turnstile iframe').locator('body').click({ timeout: 5_000 }); } catch {}
        await page.waitForURL(u => !String(u).includes('clickMemberLogin') && !String(u).includes('login.do'), { timeout: 30_000 });
      }
      if (String(page.url()).includes('login')) throw new Error('로그인 후에도 login 페이지 — 아이디/비밀번호 확인');
      await ctx.storageState({ path: SESSION_FILE });
      console.log('✅ 로그인 성공, 세션 저장');
      await browser.close();
      return;
    } catch (e) {
      await browser.close().catch(() => {});
      if (attempt === 3) throw new Error(`로그인 실패 (${3}회 시도) — 아이디/비밀번호 또는 Turnstile 확인 필요: ${e.message?.slice(0, 80)}`);
      console.log(`   ⚠ 로그인 시도 ${attempt}/3 실패 — 5초 후 재시도 (${e.message?.slice(0, 60)})`);
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

// Logged-in-only navigation is present in the DOM even when its dropdown is
// closed. The old visibility check targeted removed/hidden selectors and
// falsely declared every saved session expired, forcing a headful login on
// every run (which then timed out under launchd).
export const isLoggedInPage = async (page) =>
  !String(page.url()).includes('login')
  && await page.locator('a[href*="/logout.do"], a[href*="memberManage"]').count().then(n => n > 0).catch(() => false);

// ── 상품 페이지 로드 + 파싱 (대기·재시도) ─────────────────────────────
// 고정 1.2초 대기 후 바로 파싱하면 세트 표/가격이 아직 렌더링되지 않았거나,
// 세션이 조용히 만료되어 도매가가 숨겨진 페이지를 「품절」로 오판했다
// (드라이런 75개 중 33개 — 재로그인 후 확인하니 가격이 정상 표시됨).

/**
 * 세트 표에 가격(¥)이 나타나거나 미거래 박스가 뜰 때까지 기다린다.
 * 타임아웃은 오류가 아니다 — 진짜 품절 페이지는 끝까지 가격이 없다.
 */
export async function waitForProductContent(page, { timeout = 8000 } = {}) {
  await page.waitForFunction(() => {
    if (document.querySelector('.product-information-box.not-trading')) return true;
    const t = document.querySelector('table.set-list')?.innerText || '';
    return /¥\s*[\d,]+/.test(t);
  }, null, { timeout }).catch(() => {});
}

/**
 * 파싱 실패 시 재시도 여부 (순수 함수, 단위 테스트 대상).
 *   - 성공했거나 재시도 한도에 도달하면 재시도하지 않는다.
 *   - 로그아웃 상태면 오류 종류와 무관하게 재로그인 후 재시도 (도매가가 숨겨지므로).
 *   - 로그인 상태의 not_trading 은 확정 — 재시도해도 바뀌지 않는다.
 *   - 로그인 상태의 no_sets 는 렌더링 지연일 수 있어 한 번 더 본다.
 * 반환: 'done' | 'relogin' | 'retry'
 */
export function decideParseRetry(parsed, { loggedIn, attempt, retries }) {
  if (!parsed?.error || attempt >= retries) return 'done';
  if (!loggedIn) return 'relogin';
  if (parsed.error.kind === 'not_trading') return 'done';
  return 'retry';
}

/**
 * 상품 페이지를 열고 파싱한다. 가격을 못 읽으면 로그인 상태를 확인해
 * 재로그인 또는 추가 대기 후 재시도한다. sd.ensure() 가 브라우저를 교체할 수
 * 있으므로 반드시 반환된 page 를 이후 작업(buildProduct 등)에 사용할 것.
 * 반환: { parsed, page, attempts, relogins }
 */
export async function loadAndParseProduct(sd, url, { retries = 2, log = () => {} } = {}) {
  let page = sd.page();
  let relogins = 0;
  for (let attempt = 0; ; attempt++) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    if (String(page.url()).includes('login')) {
      await sd.ensure(); relogins++; page = sd.page();
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    }
    await waitForProductContent(page);
    const parsed = await parseProductPage(page, url);
    const loggedIn = parsed.error ? await isLoggedInPage(page) : true;
    const decision = decideParseRetry(parsed, { loggedIn, attempt, retries });
    if (decision === 'done') return { parsed, page, attempts: attempt + 1, relogins, loggedIn };
    if (decision === 'relogin') {
      log(`  ↻ 로그아웃 상태 감지 — 재로그인 후 재시도 (${attempt + 1}/${retries})`);
      await sd.ensure(); relogins++; page = sd.page();
    } else {
      log(`  ↻ 가격표 미표시 — 대기 후 재시도 (${attempt + 1}/${retries})`);
      await page.waitForTimeout(3000 * (attempt + 1));
    }
  }
}

/** 저장된 세션으로 headless 컨텍스트. 유효하지 않으면 재로그인 후 재생성. */
async function getScraperContext(chromium) {
  if (!fs.existsSync(SESSION_FILE)) await loginHeadful(chromium);
  let ctx = await chromium.launch({ headless: true }).then(b => b.newContext({ storageState: SESSION_FILE }));
  return { browser: ctx.browser(), ctx };
}

/**
 * 스크래퍼 세션 — page 접근자와 세션 만료 시 재로그인(ensure)을 제공한다.
 *   const sd = await createSdSession(chromium);
 *   await sd.page().goto(...);  await sd.ensure();  await sd.close();
 */
export async function createSdSession(chromium, { unattended = false } = {}) {
  let browser, ctx, page;
  const openContext = async () => {
    if (unattended) {
      browser = await chromium.launch();
      ctx = await browser.newContext({ storageState: fs.existsSync(SESSION_FILE) ? SESSION_FILE : undefined });
    } else {
      ({ browser, ctx } = await getScraperContext(chromium));
    }
    page = await ctx.newPage();
  };
  await openContext();
  return {
    page: () => page,
    /** 세션 만료 시 재로그인하고 새 컨텍스트로 교체 */
    async ensure() {
      await page.goto(`${BASE}/p/do/shoppingCart`, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch(() => {});
      if (String(page.url()).includes('login') || !(await isLoggedInPage(page))) {
        if (unattended) {
          try {
            await page.goto(BASE + '/p/do/clickMemberLogin', { waitUntil: 'domcontentloaded' });
            if (new URL(page.url()).origin !== BASE) throw new Error('unexpected login origin');
            await page.locator('input[name="identification"]').fill(process.env.SD_EMAIL, { timeout: 10000 });
            await page.locator('input[name="password"]').fill(process.env.SD_PASSWORD);
            await page.locator('.turnstile-form input[type="submit"]').click();
            await page.locator('a[href*="/logout.do"], a[href*="memberManage"]').first()
              .waitFor({ state: 'attached', timeout: 15000 });
            if (!await isLoggedInPage(page)) throw new Error('sign-in not confirmed');
            const temp = SESSION_FILE + '.refresh-' + process.pid;
            fs.writeFileSync(temp, JSON.stringify(await ctx.storageState()), { flag: 'wx', mode: 0o600 });
            fs.renameSync(temp, SESSION_FILE);
            return;
          } catch {
            await browser.close();
            throw new Error('공급사 로그인 미확인 — 계정 또는 수동 인증 확인 필요');
          }
        }
        await loginHeadful(chromium);
        await browser.close();
        await openContext();
      }
    },
    async close() { await browser.close(); },
  };
}

// ── 상품 설명 정제·구조화 ────────────────────────────────────────────
// 슈퍼딜리버리 詳細情報의 「注意事項」에는 공급사↔SD 간 도매 규약(이미지 사용
// 감수, 드롭시핑/購入前販売 금지, 재고 변동 고지 등)이 들어간다. 이는 welmes
// 바이어 대상 정보가 아니므로 제외한다. 반면 出荷(배송)·サイズ・容量·規格(성분)
// 은 바이어에게 유용하므로 라벨과 함께 유지한다.

/** 바이어 노출용 설명에서 제외할 도매 섹션 라벨(정확 일치, 공백 무시) */
const DEALER_ONLY_SECTION_LABELS = new Set(['注意事項']);

/**
 * 정규 섹션 템플릿. 모든 상품이 동일한 키·동일한 순서로 등록되도록 한다.
 * key: 코드/데이터 공용 정규 키 (i18n 라벨은 프론트에서 이 키로 조회)
 * ja:  UI 폴백용 일본어 라벨
 * order: 템플릿 표시 순서
 * match: 이 정규 키로 흡수할 슈퍼딜리버리 원본 라벨(공백 무시 정확 일치)
 */
// match: 실제 라이브 데이터에서 관찰된 라벨 변형을 모두 흡수한다. 라벨이 매핑되지
// 않으면 그 블록은 라벨 없는 extra가 되어 화면에 라벨 없이 노출되고 번역 비용도
// 발생하므로, 관찰된 표기는 빠짐없이 등록한다.
export const DESCRIPTION_SECTION_TEMPLATE = [
  { key: 'overview', ja: '商品説明', order: 1, match: ['商品説明', '【商品説明】', '商品詳細', '商品情報'] },
  { key: 'usage', ja: '使用方法', order: 2, match: ['使用方法', 'ご使用方法', 'お手入れ方法', '使い方', 'ご使用上の注意', '用法・用量'] },
  { key: 'size', ja: 'サイズ・容量', order: 3, match: ['サイズ・容量', 'サイズ', '容量', 'サイズ/容量', '内容量', '内容量・サイズ'] },
  { key: 'spec', ja: '規格', order: 4, match: ['規格', '成分', '素材・成分', '仕様', '全成分', '原材料', '品質表示'] },
  { key: 'shipping', ja: '出荷', order: 5, match: ['出荷', '納期', '発送', '出荷目安'] },
];

const LABEL_TO_KEY = new Map(
  DESCRIPTION_SECTION_TEMPLATE.flatMap((t) => t.match.map((label) => [label.replace(/\s+/g, ''), t.key])),
);
const KEY_ORDER = new Map(DESCRIPTION_SECTION_TEMPLATE.map((t) => [t.key, t.order]));
const KEY_JA_LABEL = new Map(DESCRIPTION_SECTION_TEMPLATE.map((t) => [t.key, t.ja]));

/** 원본 SD 라벨 → 정규 키 (매핑 없으면 null) */
function canonicalSectionKey(label) {
  return LABEL_TO_KEY.get(String(label || '').replace(/\s+/g, '')) ?? null;
}

/** overview 본문 안의 「使用方法…」 이하를 usage 섹션으로 분리 */
function splitOverviewAndUsage(overview) {
  const lines = String(overview || '').split(/\r?\n/);
  const idx = lines.findIndex((l) => /^\s*(使用方法|ご使用方法|使い方)\s*$/.test(l.trim()));
  if (idx === -1) return { overview: overview.trim(), usage: '' };
  const head = lines.slice(0, idx).join('\n').trim();
  const usage = lines.slice(idx + 1).join('\n').trim();
  return { overview: head, usage };
}

/** overview(商品説明) 본문에서 제거할 도매 규약성 라인 패턴 */
const DEALER_BOILERPLATE_PATTERNS = [
  /画像の使用/,           // 画像の使用について…版元様の監修
  /版元様の監修/,
  /広告文責/,
  /ドロップシッピング/,
  /購入前(の)?販売/,
  /転載(禁止|不可)/,
  /Amazon\s*\.?\s*co\s*\.?\s*jp/i,  // 「Amazon.co.jpでの販売はご遠慮ください」
  /^[＝=]{3,}$/,          // ＝＝＝＝ 구분선
  /^[-‐‑‒–—―ー_*＊・#~]{3,}$/,  // ----- / ――― 등 구분선 (바이어 정보 아님, 번역 낭비)
  // 제조사 리뉴얼 고지 — 모든 상품에 반복되는 정형 문구로 바이어 정보가 아니다
  /メーカーリニューアル/,
  /パッケージ・内容等.*変更/,
  /予めご了承/,
];

function isDealerBoilerplateLine(line) {
  const t = line.trim();
  if (!t) return false;
  return DEALER_BOILERPLATE_PATTERNS.some((re) => re.test(t));
}

/**
 * 섹션 값을 왕복(round-trip) 안전하게 만든다.
 *
 * `description` 컬럼은 섹션을 `\n\n`으로 이어 직렬화하고, parseStoredDescription()
 * 은 `\n{2,}`로 되쪼갠다. 따라서 섹션 값 자체에 빈 줄이 남아 있으면 재파싱 때
 * 그 조각이 라벨 없는 별도 블록(extras)으로 오인된다. 실제로 이 때문에 구분선
 * 블록이 유령 extra 섹션으로 잡혀 화면에 노출되고 번역 비용까지 발생했다.
 * 내부 빈 줄을 단일 줄바꿈으로 접어 경계를 모호하지 않게 만든다.
 */
function collapseBlankLines(value) {
  return String(value || '').replace(/\n{2,}/g, '\n').trim();
}

/**
 * 원시 섹션 데이터를 바이어 노출용 설명으로 정제·정규화한다. 순수 함수.
 *
 * - 슈퍼딜리버리의 다양한 라벨을 정규 키(overview/usage/size/spec/shipping)로
 *   흡수하고, 항상 동일한 템플릿 순서로 재배열한다.
 * - 도매 전용 섹션(注意事項)과 overview에 새어든 도매 규약 라인은 제거한다.
 * - 정규 템플릿에 없는 라벨은 그대로 뒤에 유지한다(정보 손실 방지).
 *
 * @param {string} overview 商品説明 본문(使用方法 포함)
 * @param {{label: string, value: string}[]} sections 詳細情報 dt/dd 쌍
 * @param {object} [opts]
 * @param {number} [opts.maxLength=5000]
 * @returns {{ description: string, sections: {key: string|null, label: string, value: string}[] }}
 *   description: 라벨 포함 정제 텍스트(기존 단일 컬럼 호환)
 *   sections: 정규화·정렬된 구조화 섹션(각 항목에 정규 key 포함, 번역 입력용)
 */
export function buildProductDescription(overview = '', sections = [], opts = {}) {
  const maxLength = opts.maxLength ?? 5000;

  // overview에서 도매 규약성 라인 제거 (제품 정보 라인은 보존)
  const cleanedOverview = String(overview || '')
    .split(/\r?\n/)
    .filter((line) => !isDealerBoilerplateLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // overview 본문에서 使用方法 분리
  const { overview: overviewBody, usage: usageFromOverview } = splitOverviewAndUsage(cleanedOverview);

  // 후보 섹션을 정규 키로 매핑 (도매 전용 섹션 제외)
  const byKey = new Map();       // key -> value (정규 섹션)
  const extras = [];             // 템플릿에 없는 섹션 (원본 라벨 유지)

  const pushKey = (key, value) => {
    const v = String(value || '').trim();
    if (!key || !v) return;
    byKey.set(key, byKey.has(key) ? `${byKey.get(key)}\n${v}` : v);
  };

  if (overviewBody) pushKey('overview', overviewBody);
  if (usageFromOverview) pushKey('usage', usageFromOverview);

  for (const s of sections || []) {
    const label = String(s.label || '').trim();
    const value = String(s.value || '').trim();
    if (!label || !value) continue;
    if (DEALER_ONLY_SECTION_LABELS.has(label.replace(/\s+/g, ''))) continue;
    const key = canonicalSectionKey(label);
    if (key) pushKey(key, value);
    else extras.push({ key: null, label, value });
  }

  // 정규 섹션을 템플릿 순서로 정렬. 값은 왕복 안전하게 접는다(빈 줄 제거) —
  // 그렇지 않으면 재파싱 시 섹션 내부 빈 줄이 유령 extra 블록으로 오인된다.
  const structured = [...byKey.entries()]
    .map(([key, value]) => ({ key, label: KEY_JA_LABEL.get(key), value: collapseBlankLines(value) }))
    .filter((s) => s.value)
    .sort((a, b) => (KEY_ORDER.get(a.key) ?? 99) - (KEY_ORDER.get(b.key) ?? 99));
  structured.push(...extras
    .map((s) => ({ ...s, value: collapseBlankLines(s.value) }))
    .filter((s) => s.value));

  // 기존 description 컬럼 호환: 라벨 포함 텍스트로 직렬화 (overview는 라벨 생략)
  const description = structured
    .map((s) => (s.key === 'overview' ? s.value : `${s.label}\n${s.value}`))
    .join('\n\n')
    .slice(0, maxLength);

  return { description, sections: structured };
}

/**
 * Reverse of buildProductDescription's serialization: split a stored (already
 * cleaned, template-ordered) description string back into canonical sections.
 * Used when re-queuing translation for products stored before structured
 * sections were persisted. Blocks are separated by a blank line; the first
 * block without a known label is treated as overview.
 *
 * @param {string} description
 * @returns {{key: string|null, label: string, value: string}[]}
 */
export function parseStoredDescription(description = '') {
  const text = String(description || '').trim();
  if (!text) return [];
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);

  // Merge by canonical key: a stored description can legitimately contain more
  // than one block mapping to the same key (e.g. an unlabeled lead paragraph
  // followed by a 【商品説明】 block, or 使用方法 split across blocks). Emitting
  // duplicates would produce repeated sections on the page and duplicate keys in
  // the translation payload, so same-key blocks are concatenated and the result
  // is returned in canonical template order, with extras last in document order.
  const byKey = new Map();
  const extras = [];
  blocks.forEach((block, i) => {
    const lines = block.split('\n');
    const firstLine = lines[0].trim();
    const key = canonicalSectionKey(firstLine);
    if (key) {
      const value = lines.slice(1).join('\n').trim();
      if (value) byKey.set(key, byKey.has(key) ? `${byKey.get(key)}\n${value}` : value);
    } else if (i === 0) {
      // first unlabeled block = overview
      byKey.set('overview', byKey.has('overview') ? `${byKey.get('overview')}\n${block}` : block);
    } else {
      // unlabeled trailing block — keep as an extra (no data loss)
      extras.push({ key: null, label: '', value: block });
    }
  });

  const out = [...byKey.entries()]
    .map(([key, value]) => ({ key, label: KEY_JA_LABEL.get(key), value }))
    .sort((a, b) => (KEY_ORDER.get(a.key) ?? 99) - (KEY_ORDER.get(b.key) ?? 99));
  out.push(...extras);
  return out;
}

// ── 상품 이미지 정규화 ───────────────────────────────────────────────
/**
 * 갤러리에서 수집한 원시 이미지 후보 문자열(src/data-src/srcset)을
 * 상품 대표 이미지 URL 목록으로 정규화한다. 순수 함수(브라우저 비의존)라
 * 단위 테스트 대상이다.
 *
 * 규칙:
 *  1) `c.superdelivery.com/…/product_image/…` CDN 경로만 추출.
 *  2) sdId가 있으면 파일명이 해당 SD ID로 시작하는 이미지만 허용 →
 *     この企業の関連商品 / よく一緒にチェックされている商品 등 추천 섹션의
 *     다른 상품 이미지를 배제(2차 방어).
 *  3) 같은 원본 이미지의 `.webp`/`.jpg` 및 CDN 변환 prefix(`sa`/`sap`) 차이는
 *     동일 이미지로 보고 중복 제거하되, 원본(non-webp) URL을 우선 보존.
 *
 * @param {string[]} candidates 원시 후보 문자열 배열
 * @param {string|null} sdId 이 상품의 SD 품번
 * @returns {string[]} `https://…` 절대 URL 목록(문서 순서 유지)
 */
export function normalizeProductImages(candidates, sdId = null) {
  const idFilter = sdId ? new RegExp(`product_image/[^\\s"')]*/${sdId}[_.]`) : null;
  const paths = (candidates || [])
    .map(s => String(s).match(/c\.superdelivery\.com\/[^\s"')]*product_image\/[^\s"')]+/)?.[0] || '')
    .filter(Boolean)
    .filter(p => !idFilter || idFilter.test(p));

  const seen = new Map();
  const images = [];
  for (const p of paths) {
    const path = p.replace(/^https?:\/\//, '').replace(/^\/\//, '');
    const sourcePath = path.match(/product_image\/.*$/)?.[0] ?? path;
    const key = sourcePath.replace(/\.webp(?=($|\?))/, '');
    const isWebp = /\.webp(?=($|\?))/.test(path);
    const url = `https://${path}`;
    if (seen.has(key)) {
      const idx = seen.get(key);
      // 원본(non-webp) URL을 우선 보존
      if (!isWebp && /\.webp(?=($|\?))/.test(images[idx])) images[idx] = url;
      continue;
    }
    seen.set(key, images.length);
    images.push(url);
  }
  return images;
}

// ── 상품 페이지 파싱 ─────────────────────────────────────────────────
/**
 * 상품 페이지(/p/r/pd_p/…)를 파싱해 세트 가격·재고·이미지·breadcrumb 등을 반환.
 * 브랜드/카테고리 결정(추가 네비게이션 필요)은 각 스크립트의 몫 — 모니터는
 * 이 함수만으로 가격/재고 비교를 한다.
 *
 * 반환: { sdId, name, setOptions, stock, jan, images, description,
 *         brandLink, dealerFallback, dealerUrl, genres, discount, error }
 * error: { kind: 'not_trading'|'no_sets', message } — 세트/가격을 못 읽은 경우
 */
export async function parseProductPage(page, productUrl) {
  const sdId = productUrl.match(/pd_p\/(\d+)/)?.[1] ?? null;
  const data = await page.evaluate(() => {
    const clean = (s) => s.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();

    // 상품명(h1) — 'NEW' 배지 등 잡문자 제거
    const h1 = document.querySelector('h1')?.innerText ?? '';
    const name = clean(h1.replace(/^\s*NEW\s*/i, '')).split('\n')[0].trim();

    // 세트 표 — tr이 레이아웃 조각으로 쪼개져 있어, 표 전체를 줄 단위로 읽어
    // 'S번호' 줄 마커 기준으로 세트별 텍스트 블록을 재조립한다
    const tableEl = document.querySelector('table.set-list');
    const setBlocks = [];
    if (tableEl) {
      for (const raw of tableEl.innerText.split('\n')) {
        const t = raw.trim();
        if (!t) continue;
        const m = t.match(/^(S\d+)(?![0-9])(.*)$/);
        if (m) setBlocks.push((m[1] + ' ' + m[2].trim()).trim());
        else if (setBlocks.length) setBlocks[setBlocks.length - 1] += ' ' + t;
      }
    }

    // 브랜드·장르 — .brand-genre 블록 안 링크만 사용 (헤더 메가메뉴 오염 방지).
    // 명시적 브랜드 링크(word= 검색 / br= 업체 refine)와 출기업 breadcrumb fallback
    // (「…（すべてのジャンル）」)을 분리 — breadcrumb은 브랜드가 아니라 업체명이다.
    const crumbLinks = [...document.querySelectorAll('.brand-genre a[href*="/p/do/dpsl/"], .brand-genre a[href*="/p/do/psl/"]')]
      .map(a => ({ text: a.innerText.trim(), isBrand: a.href.includes('word=') || /[?&]br=/.test(a.href), href: a.href }));
    let brandLink = '';
    let dealerFallback = '';
    let dealerUrl = '';
    const genres = [];
    for (const c of crumbLinks) {
      if (c.isBrand) { brandLink = brandLink || c.text; continue; }
      if (c.text.includes('すべてのジャンル')) { dealerFallback = c.text.replace(/（すべてのジャンル）/, '').trim(); dealerUrl = c.href; continue; }
      if (c.text) genres.push(c.text);
    }

    // 이미지 — 메인 상품 갤러리(product_image_preview)에서만 CDN 경로 수집.
    // 하단 추천 섹션(この企業の関連商品 / よく一緒にチェックされている商品 /
    // 最近チェックした商品)은 `recommend-img` 클래스를 쓰므로 셀렉터에서 제외된다.
    // 과거에는 페이지 전체 `img`를 긁어 추천 상품 이미지까지 등록되는 버그가 있었다.
    // DOM에서는 원시 후보 문자열만 수집하고, 필터·정규화·중복 제거는
    // 순수 함수 normalizeProductImages()가 처리한다(단위 테스트 대상).
    const imageCandidates = [...document.querySelectorAll(
      'picture.product_image_preview img, picture.product_image_preview source, '
      + 'img.product_image_preview, source.product_image_preview, '
      + '.thum-image-box-wrapper .product_image_preview_thumbnail img, '
      + '.thum-image-box-wrapper .product_image_preview_thumbnail source, '
      + '.detail-modal-thum-box img, #product_image_detail img'
    )].flatMap(el => [el.getAttribute('src') || '', el.getAttribute('data-src') || '', el.getAttribute('srcset') || '']);

    // 상품설명 — 본문(商品説明)과 詳細情報(dt/dd) 섹션을 원시 수집.
    // 정제·도매규약 필터·직렬화는 브라우저 밖 순수 함수 buildProductDescription()가 담당.
    const overviewEl = document.querySelector('.product-more-txt .product-comment, .product-more-txt');
    const overviewRaw = overviewEl ? overviewEl.innerText : '';

    const descSections = [];
    const dl = document.querySelector('.product-detail-infolist');
    if (dl) {
      const nodes = [...dl.children];
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].tagName !== 'DT') continue;
        const label = nodes[i].innerText.trim();
        const dd = nodes[i + 1] && nodes[i + 1].tagName === 'DD' ? nodes[i + 1] : null;
        if (!dd) continue;
        // 商品説明 섹션은 overviewRaw로 이미 잡으므로 중복 회피
        if (label.replace(/\s+/g, '') === '商品説明') continue;
        const value = dd.innerText.trim();
        if (label && value) descSections.push({ label, value });
      }
    }

    const isNotTrading = !!document.querySelector('.product-information-box.not-trading');
    const orderableInputs = tableEl?.querySelectorAll('td.td-quantities input[name="quantities[]"]:enabled:not([readonly])').length ?? 0;
    return { name, setBlocks, orderableInputs, brandLink, dealerFallback, dealerUrl, genres, imageCandidates, overviewRaw, descSections, isNotTrading };
  });

  // 이미지 필터·정규화·중복 제거 (브라우저 밖 순수 로직, 단위 테스트 대상)
  data.images = normalizeProductImages(data.imageCandidates, sdId);

  // 설명 정제·구조화 (도매 규약 제외, 브라우저 밖 순수 로직, 단위 테스트 대상)
  const built = buildProductDescription(data.overviewRaw, data.descSections);
  data.description = built.description;
  data.descriptionSections = built.sections;

  // 세트 블록 텍스트 → SetOption 변환 (라벨·콜론·금액 사이에 개행/탭이 끼므로 \s 허용)
  const setOptions = [];
  let stock = DEFAULT_STOCK, jan = null;
  const observedCounts = [];
  for (const block of data.setBlocks) {
    const id = block.match(/^S\d+/)?.[0];
    if (!id) continue;
    // 가격 형식: "卸単価 ¥627 ¥595 1セット（6点）：¥3,486" — 세트 총액이 （N点） 뒤에 온다.
    // 세트 총액이 없으면 마지막 ¥(개당 세抜 단가) × 수량으로 계산.
    const yen = [...block.matchAll(/¥\s*([\d,]+)/g)].map(m => Number(m[1].replace(/,/g, '')));
    const setTotalM = block.match(/(\d+)\s*点\s*[）)]\s*[：:]?\s*¥\s*([\d,]+)/);
    const unitsPerSet = Number(setTotalM?.[1] ?? block.match(/(\d+)\s*点/)?.[1] ?? 1);
    const sdSetTotal = setTotalM
      ? Number(setTotalM[2].replace(/,/g, ''))
      : (yen[yen.length - 1] ?? 0) * unitsPerSet;
    if (!sdSetTotal) continue;
    const openPrice = block.match(/参考上代\s*[：:]?\s*¥\s*([\d,]+)/)?.[1];
    const refPrice = openPrice ? Number(openPrice.replace(/,/g, '')) : null;
    const desc = (block.match(/^S\d+\s+(.+?)(?=\s*JAN|\s*参考上代|\s*卸単価|$)/)?.[1] || '')
      .replace(/JAN\s*[：:]\s*\d+/g, '').trim() || `Set ${id}`;
    const wholesale = Math.round(sdSetTotal * MARGIN);
    const original = refPrice ? refPrice * unitsPerSet : Math.round(wholesale * ORIGINAL_FALLBACK);
    // `sourcePrice` is the 卸単価 (税抜) we actually pay. Keeping it means a MARGIN
    // change is a recomputation instead of dividing the selling price back out —
    // that inference cannot survive a hand-edited price and cannot recover the
    // rounding applied here (of 229 products, only 13 divide back to a whole yen).
    setOptions.push({
      id, description: desc, unitsPerSet,
      wholesalePrice: wholesale, originalPrice: original,
      sourcePrice: sdSetTotal,
    });
    jan ??= block.match(/JAN\s*[：:]\s*(\d{8,13})/)?.[1] ?? null;
    const rest = block.match(/残り\s*(\d+)/);
    const soldOut = /\bSOLD\s*OUT\b|在庫\s*[：:]?\s*(?:なし|無し|切れ)|売り切れ|完売/i.test(block);
    observedCounts.push(soldOut ? 0 : rest ? Number(rest[1]) : null);
    if (/(なし|切れ)/.test(block)) stock = Math.min(stock, 0);
    else if (rest) stock = Math.min(stock, Number(rest[1]));
  }

  if (!setOptions.length) {
    return {
      sdId, name: data.name, setOptions: [], stock: 0, jan, images: data.images,
      description: data.description, descriptionSections: data.descriptionSections,
      brandLink: data.brandLink, dealerFallback: data.dealerFallback,
      dealerUrl: data.dealerUrl, genres: data.genres, discount: 0,
      error: {
        kind: data.isNotTrading ? 'not_trading' : 'no_sets',
        message: data.isNotTrading
          ? '미거래 업체 — 도매가(卸単価) 비공개. 거래 신청 후 등록 가능'
          : '세트/가격 정보 없음 (품절 또는 비공개)',
      },
    };
  }

  const s1 = setOptions[0];
  const discount = s1.originalPrice > s1.wholesalePrice ? Math.round((1 - s1.wholesalePrice / s1.originalPrice) * 100) : 0;

  return {
    sdId,
    name: data.name,
    setOptions,
    completeSets: setOptions.length === data.setBlocks.length
      && data.setBlocks.every(block => /卸単価[\s\S]*¥\s*[\d,]+/.test(block)),
    allOptionsOrderable: data.orderableInputs === data.setBlocks.length && !observedCounts.includes(0),
    soldOutOptions: setOptions.filter((_, index) => observedCounts[index] === 0).map(option => option.id),
    observedStock: observedCounts.length === data.setBlocks.length && observedCounts.every(n => n === 0) ? 0
      : setOptions.length === 1 && data.setBlocks.length === 1 && setOptions[0].unitsPerSet === 1 ? observedCounts[0] : null,
    stock,
    jan,
    images: data.images,
    description: data.description,
    descriptionSections: data.descriptionSections,
    brandLink: data.brandLink,
    dealerFallback: data.dealerFallback,
    dealerUrl: data.dealerUrl,
    genres: data.genres,
    discount,
    error: null,
  };
}

// ── 업체 브랜드 목록 ─────────────────────────────────────────────────
// 상품 breadcrumb 의 출기업(업체) 페이지에서 브랜드 refine 링크 텍스트를 긁어
// 그 업체가 실제 취급하는 브랜드 목록으로 쓴다 — 상품명 기반 추론의 1차 후보.
// 업체당 1회만 fetch 하고 캐시. 실패해도 다음 후보(DB 기존 브랜드)로 이어진다.
const dealerBrandCache = new Map();
export async function getDealerBrands(page, dealerUrl) {
  if (!dealerUrl) return [];
  if (dealerBrandCache.has(dealerUrl)) return dealerBrandCache.get(dealerUrl);
  dealerBrandCache.set(dealerUrl, []); // 실패 반복 방지
  try {
    await page.goto(dealerUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(1500);
    if (String(page.url()).includes('login')) return [];
    const brands = await page.$$eval('.refine-search-list a[href*="br="]', as =>
      as.map(a => a.innerText.trim()).filter(Boolean)
    );
    dealerBrandCache.set(dealerUrl, brands);
    if (brands.length) console.log(`   🏷 업체 브랜드 ${brands.length}개 로드 — 상품명 추론에 사용`);
    return brands;
  } catch { return []; }
}

// ── 상품 등록 (import / monitor 공용) ────────────────────────────────

/** CDN 이미지를 Supabase Storage로 업로드 (최대 8장) */
export async function uploadProductImages(supabase, images) {
  const urls = [];
  for (const src of images.slice(0, 8)) {
    try {
      const res = await fetch(src, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const ext = (src.match(/\.(jpe?g|png|gif|webp)/i)?.[1] || 'jpg').toLowerCase();
      const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('product-images').upload(path, buf, { contentType: res.headers.get('content-type') || `image/${ext}`, cacheControl: '31536000', upsert: false });
      if (error) throw error;
      urls.push(supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl);
    } catch (e) {
      console.warn(`   ⚠ 이미지 실패 ${src.slice(-40)}: ${e.message}`);
    }
  }
  return urls;
}

/**
 * 등록 — sd_product_id 중복이면 skip. 성공 시 감시 목록(watchlist) 정리:
 * 수집 당시 품절/미거래로 감시 목록에 있던 상품이 다른 경로(import 재실행 등)로
 * 등록됐다면 감시할 필요가 없다. sd_watchlist 테이블이 없으면 조용히 무시.
 */
export async function insertProduct(supabase, p, options = {}) {
  const { data: dup } = await supabase.from('products_admin').select('id').eq('sd_product_id', p.sdId).maybeSingle();
  if (dup) return { skipped: true }; // 중복 상품은 enrichment job도 생성하지 않는다

  const images = await uploadProductImages(supabase, p.images);
  const row = {
    name: p.name, name_en: p.nameEn, brand: p.brand, category: p.category,
    image: images[0] || p.image, images,
    original_price: p.originalPrice, wholesale_price: p.wholesalePrice, discount: p.discount,
    tags: p.tags, description: p.description, stock: p.stock, status: p.status,
    set_options: p.setOptions, sd_product_id: p.sdId, jan: p.jan || null,
    sd_dealer_id: p.dealerId, sd_dealer_name: p.dealerName,
    // Cost side, admin-only. Recorded at import so a later MARGIN change does not
    // have to guess it back out of the selling price.
    sd_wholesale_price: p.setOptions?.[0]?.sourcePrice ?? null,
    sd_price_checked_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('products_admin').insert([row]).select('id').single();
  if (error) {
    if (String(error.message).includes('sd_product_id'))
      throw new Error(`sd_product_id 컬럼 없음 — Supabase SQL Editor에서 supabase/migrations/20260912_sd_source.sql 실행 후 재시도 (${error.message})`);
    throw new Error(error.message);
  }
  await supabase.from('sd_watchlist').delete().eq('sd_product_id', p.sdId); // 실패해도 등록에는 지장 없음

  // 영문명 enrichment 작업 큐잉 — 등록 성공이 최우선이므로 실패해도 throw하지 않는다.
  // (성공 기준: "API 장애가 Super Delivery 수집 성공에 미치는 영향 0건")
  let enrichment = null;
  const enrichOptions = options.enrichment;
  if (enrichOptions?.enabled) {
    enrichment = await enqueueEnrichmentForProduct(
      supabase,
      {
        id: data.id,
        name: p.name,
        brand: p.brand,
        category: p.category,
        description: p.description,
        sd_product_id: p.sdId,
        jan: p.jan || null,
      },
      enrichOptions.officialSources || [],
      {
        provider: enrichOptions.provider,
        model: enrichOptions.model,
        env: enrichOptions.env,
        grounding: enrichOptions.grounding,
        priority: enrichOptions.priority,
        maxAttempts: enrichOptions.maxAttempts,
      },
    );
  }

  // 상품 설명 다국어 번역 작업 큐잉 — 이름 enrichment와 동일하게 등록 성공이
  // 최우선이므로 실패해도 throw하지 않는다(enqueueTranslationForProduct는 never-throw).
  let translation = null;
  const translationOptions = options.translation;
  if (translationOptions?.enabled) {
    translation = await enqueueTranslationForProduct(
      supabase,
      { id: data.id, sd_product_id: p.sdId, descriptionSections: p.descriptionSections || [] },
      {
        provider: translationOptions.provider,
        model: translationOptions.model,
        env: translationOptions.env,
        targetLangs: translationOptions.targetLangs,
        priority: translationOptions.priority,
        maxAttempts: translationOptions.maxAttempts,
      },
    );
  }
  return { id: data.id, images: images.length, enrichment, translation };
}

/**
 * 파싱 결과(parsed) → 등록용 상품 객체. 브랜드 결정 우선순위:
 *   1. brandOption (--brand 옵션 — 브랜드 refine으로 좁힌 목록이면 신뢰 가능)
 *   2. 상품 페이지의 명시적 브랜드 링크(word=/br=)
 *   3. 상품명 기반 추론 — 업체 브랜드 목록(업체 페이지에서 1회 로드·캐시) → DB 기존 브랜드 (긴 이름 우선 매칭)
 *   4. 출기업 breadcrumb (업체명 — 브랜드는 아니지만 이전 동작 유지)
 */
export async function buildProduct(page, parsed, { brandOption = '', knownBrands = [], status = 'inactive' } = {}) {
  // parseProductPage returns an empty setOptions with `error` set when no set is
  // purchasable (sold out, or the dealer is not trading with us). Reading
  // setOptions[0] then threw a bare TypeError that said nothing about the cause.
  if (!parsed?.setOptions?.length) {
    throw new Error(parsed?.error?.message || '세트/가격 정보 없음 — buildProduct 호출 전 parsed.error 확인 필요');
  }
  const dealerBrands = await getDealerBrands(page, parsed.dealerUrl);
  const brand =
    brandOption
    || parsed.brandLink
    || inferBrandFromName(parsed.name, dealerBrands)
    || inferBrandFromName(parsed.name, knownBrands)
    || parsed.dealerFallback
    || 'Unknown';

  // 카테고리 결정: 상품명+장르 → 설명 순으로 키워드 매칭, 그래도 없으면 Health Food
  const cat = mapCategory(`${parsed.name}\n${parsed.genres.join(' ')}`)
    ?? mapCategory(parsed.description.slice(0, 800))
    ?? { category: 'Health Food', subcategory: 'Supplements' };

  // ProductCard/ProductDetail render tags as marketing badges (Sale/Best/New/Hot only) —
  // genre, JAN code, and source name aren't marketing tags and rendered as raw gray badges.
  return {
    sdId: parsed.sdId,
    jan: parsed.jan || null,
    name: parsed.name,
    nameEn: parsed.name, // 일본어 원명 그대로 — 관리자 화면에서 영문명 수정 권장
    brand,
    category: cat.category,
    subcategory: cat.subcategory,
    image: parsed.images[0] || '',
    images: parsed.images,
    originalPrice: parsed.setOptions[0].originalPrice,
    wholesalePrice: parsed.setOptions[0].wholesalePrice,
    discount: parsed.discount,
    tags: parsed.discount > 0 ? ['Sale'] : [],
    description: parsed.description,
    descriptionSections: parsed.descriptionSections || [],
    stock: parsed.stock,
    status,
    setOptions: parsed.setOptions,
    dealerId: parsed.dealerUrl.match(/dpsl\/(\d+)/)?.[1] ?? null,
    dealerName: parsed.dealerFallback || null,
  };
}

/**
 * 활성 브랜드 공식 도메인 레지스트리(brand_official_sources)를 로드한다.
 * enrichment worker가 grounding 근거를 검증할 때 사용한다. 테이블이 아직
 * 없거나(20260920 마이그레이션 미적용) 조회가 실패해도 수집을 막지 않도록
 * 빈 배열을 반환하고 경고만 남긴다.
 */
export async function loadOfficialSources(supabase) {
  try {
    const { data, error } = await supabase.from('brand_official_sources').select('*').eq('active', true);
    if (error) throw error;
    return data || [];
  } catch (e) {
    console.log(`  ⚠ 공식 도메인 레지스트리 로드 실패 — 영문명은 생성(generated) 경로로만 처리됩니다 (${e.message})`);
    return [];
  }
}

/**
 * insertProduct 로 넘길 enrichment 옵션 묶음을 만든다. --no-enrich 등으로
 * 비활성화하면 enabled=false 가 되어 기존 등록 동작을 그대로 유지한다.
 */
export function buildEnrichmentOptions({
  enabled = true, officialSources = [], provider = 'openai', model = '',
  env = process.env, grounding = true, priority = 0, maxAttempts = 3,
} = {}) {
  return { enabled, officialSources, provider, model, env, grounding, priority, maxAttempts };
}

/**
 * 등록 시 상품 설명 다국어 번역 큐잉 옵션. 번역은 official-source grounding이
 * 불필요하므로 enrichment보다 단순하다. enabled=false면 기존 동작 유지.
 */
export function buildTranslationOptions({
  enabled = true, provider = 'openai', model = '', env = process.env,
  targetLangs, priority = 0, maxAttempts = 3,
} = {}) {
  return { enabled, provider, model, env, targetLangs, priority, maxAttempts };
}

// ── 대량 등록 대상 URL 목록 (순수 함수, 단위 테스트 대상) ─────────────

/** 상품 URL → SD 상품 ID (없으면 null) */
export function sdIdFromUrl(url) {
  return String(url).match(/pd_p\/(\d+)/)?.[1] ?? null;
}

/**
 * 수집 순서(목록 정렬 순)의 URL 을 등록 순서로 바꾼다.
 *   - SD 상품 ID 기준 중복 제거 (첫 등장 위치 유지)
 *   - reverse=true 면 뒤집는다 — so=newly(최신순) 목록을 역순 등록하면
 *     가장 최신 상품이 마지막에 등록되어 WELMES created_at 기준 최상단에 온다.
 */
export function orderProductUrls(urls, { reverse = false } = {}) {
  const seen = new Set();
  const unique = [];
  for (const u of urls) {
    const id = sdIdFromUrl(u);
    const key = id ?? u;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(u);
  }
  return reverse ? unique.reverse() : unique;
}

/** 이미 등록된 SD 상품 ID 를 제외 (재개 시 페이지 로드 없이 건너뛰기). 순서 유지. */
export function filterUnregisteredUrls(urls, registeredIds) {
  const set = registeredIds instanceof Set ? registeredIds : new Set([...registeredIds].map(String));
  return urls.filter((u) => !set.has(String(sdIdFromUrl(u))));
}

/** URL 목록 파일 내용 검증 — 형식이 다르면 throw (잘못된 파일로 엉뚱한 등록 방지) */
export function parseUrlListFile(text) {
  const data = JSON.parse(text);
  const urls = Array.isArray(data) ? data : data?.urls;
  if (!Array.isArray(urls) || !urls.every((u) => typeof u === 'string' && sdIdFromUrl(u))) {
    throw new Error('URL 목록 파일 형식 오류 — { urls: ["https://www.superdelivery.com/p/r/pd_p/…"] } 이어야 합니다');
  }
  for (const u of urls) {
    const h = new URL(u).hostname;
    if (!['superdelivery.com', 'www.superdelivery.com'].includes(h)) throw new Error(`URL 목록에 Superdelivery 외 호스트: ${u}`);
  }
  return { urls, source: data?.source ?? null, collectedAt: data?.collectedAt ?? null };
}
