import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadLocalEnv } from "../scripts/lib/product-name-providers.mjs";
const env = loadLocalEnv(),
  base = "http://127.0.0.1:4213";
let server, browser;
const uid = "00000000-0000-0000-0000-000000000001";
const user = {
  id: uid,
  email: "admin@example.test",
  aud: "authenticated",
  role: "authenticated",
  app_metadata: { provider: "email" },
  user_metadata: {},
  email_confirmed_at: new Date().toISOString(),
};
const profile = {
  id: uid,
  auth_id: uid,
  email: user.email,
  company_name: "WELMES Test",
  representative: "테스트 관리자",
  status: "approved",
  is_admin: true,
  application_state: "submitted",
};
const buyer = {
  ...profile,
  id: "buyer-id",
  company_name: "Test Buyer",
  is_admin: false,
  status: "pending",
  application_state: "submitted",
};
const order = {
  id: "TEST-ORDER-1",
  member_id: "buyer-id",
  member_name: "Test Buyer",
  status: "processing",
  payment_status: "paid",
  date: "2026-10-02",
  subtotal: 10000,
  vat: 1000,
  total: 11000,
  order_items: [],
};
const snapshot = {
  generated_at: new Date().toISOString(),
  days: 30,
  start: "2026-09-03",
  end: "2026-10-02",
  paid_total: 1248500,
  previous_paid_total: 1000000,
  paid_orders: 12,
  previous_paid_orders: 10,
  buyers: 5,
  average_order: 104042,
  daily: Array.from({ length: 30 }, (_, i) => ({
    day: `2026-09-${String(i + 1).padStart(2, "0")}`,
    total: i % 3 ? 0 : 124850,
    orders: i % 3 ? 0 : 1,
  })),
  customers: [{ id: "buyer-id", name: "Test Buyer", total: 11000, orders: 1 }],
  queues: {
    reviews: 2,
    drafts: 3,
    changes: 1,
    wire: 2,
    overdue_wire: 1,
    shipping: 3,
    support: 1,
    failed_payments: 0,
    mail: 0,
    supplier_changes: 2,
  },
  catalogue: {
    total: 5968,
    active: 229,
    published: 0,
    ready_active: 57,
    blocked_active: 172,
  },
  members: { total: 10, approved: 5, rejected: 1 },
};
before(async () => {
  server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "4213",
      "--strictPort",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timeout")), 15000);
    server.stdout.on("data", (d) => {
      if (String(d).includes("127.0.0.1:4213")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  browser = await chromium.launch();
  mkdirSync("docs/admin-previews", { recursive: true });
});
after(async () => {
  await browser?.close();
  server?.kill("SIGTERM");
});
async function setup(
  page,
  { failSnapshot = false, failPage = false, failSave = false, failTraffic = false, emptyTraffic = false } = {},
) {
  const key = `sb-${new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
  const token = `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, aud: "authenticated", role: "authenticated" })).toString("base64url")}.test`;
  await page.addInitScript(
    ({ key, user, token }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          access_token: token,
          refresh_token: "test",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          token_type: "bearer",
          user,
        }),
      );
      localStorage.setItem("welmes-lang", "en");
    },
    { key, user, token },
  );
  await page.route("**/api/traffic",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({enabled:false})}));
  const calls = [];
  let currentOrder = { ...order };
  await page.route("**/*.supabase.co/**", async (route) => {
    const u = route.request().url();
    let body = [];
    if (u.includes("/auth/v1/user")) body = user;
    else if (u.includes("/rest/v1/members")) body = profile;
    else if (u.includes("admin_traffic_snapshot")) {
      calls.push(route.request().postDataJSON());
      if(failTraffic)return route.fulfill({status:400,contentType:"application/json",body:'{"message":"Report failed"}'});
      body=emptyTraffic?{...traffic,first_seen:null,summary:{sessions:0,organic:0,ai:0,unknown:0,unknown_country:0,pageviews:0,applications:0,inquiries:0},daily:[],countries:[],channels:[],sources:[],landings:[],languages:[],devices:[],campaigns:[],funnel:[],search_imports:[]}:traffic;
    } else if(u.includes("admin_import_search_console")){calls.push(route.request().postDataJSON());body=1;}
    else if (u.includes("admin_console_snapshot")) {
      if (failSnapshot) {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: '{"message":"Query failed"}',
        });
      }
      body = { ...snapshot, days: route.request().postDataJSON().p_days };
    } else if ((u.includes("admin_console_page") || u.includes("admin_order_page"))) {
      const args = route.request().postDataJSON();
      if (u.includes("admin_order_page")) args.p_kind="orders";
      calls.push(args);
      if (failPage)
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: '{"message":"Page failed"}',
        });
      body = {
        total: 26,
        items:
          args.p_kind === "orders"
            ? [currentOrder]
            : [
                {
                  ...buyer,
                  company_name: args.p_offset
                    ? "Second page buyer"
                    : "Test Buyer",
                },
              ],
      };
    } else if (u.includes("admin_update_order")) {
      const args = route.request().postDataJSON();
      calls.push(args);
      if (failSave) {
        failSave = false;
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: '{"message":"Save failed"}',
        });
      }
      currentOrder = {
        ...currentOrder,
        status: args.p_status,
        tracking_number: args.p_tracking,
      };
      body = { id: args.p_id, status: args.p_status };
    } else if (u.includes("catalog_facets"))
      body = { total: 0, brands: [], priceMin: 0, priceMax: 0 };
    else if (u.includes("catalog_admin_page")) body = { total: 0, items: [] };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  calls.recover = () => {
    failSnapshot = false;
  };
  return calls;
}
test("executive overview opens filtered tasks, persists tab URLs, pages buyers and provides order details", async () => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
  });
  const calls = await setup(page);
  try {
    await page.goto(base + "/admin");
    await page
      .getByRole("heading", { name: "매출의 흐름, 운영의 다음 단계." })
      .waitFor();
    await page.screenshot({
      path: "docs/admin-previews/overview-desktop.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "표로 보기", exact: true }).click();
    await page.getByRole("table", { name: "일별 결제 완료 주문액" }).waitFor();
    await page.getByRole("button", { name: /사업자 심사/ }).click();
    await page.getByRole("button", { name: "Test Buyer 상세 보기" }).waitFor();
    assert.ok(
      calls.some((c) => c.p_kind === "members" && c.p_filter === "submitted"),
    );
    assert.match(page.url(), /tab=members/);
    await page.getByRole("button", { name: "Next page", exact: true }).click();
    await page
      .getByRole("button", { name: "Second page buyer 상세 보기" })
      .waitFor();
    assert.ok(calls.some((c) => c.p_offset === 25));
    await page
      .getByRole("button", { name: "Second page buyer 상세 보기" })
      .click();
    await page.getByRole("dialog", { name: "바이어 상세" }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "주문 · 배송", exact: true })
      .click();
    await page.getByRole("button", { name: "TEST-ORDER-1 주문 상세" }).click();
    await page.getByRole("dialog", { name: "주문 TEST-ORDER-1" }).waitFor();
    await page.getByRole("link", { name: "주문서 인쇄" }).waitFor();
    await page.keyboard.press("Escape");
    await page.reload();
    assert.match(page.url(), /tab=orders/);
    await page.getByLabel("주문 필터").selectOption("shipping");
    await page.waitForTimeout(350);
    assert.ok(calls.some((c) => c.p_filter === "shipping"));
  } finally {
    await page.close();
  }
});
test("dashboard errors are explicit and recoverable, mobile menu fits screen and closes after navigation", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const calls = await setup(page, { failSnapshot: true });
  try {
    await page.goto(base + "/admin");
    await page.getByRole("alert").waitFor();
    calls.recover();
    await page.getByRole("button", { name: "다시 조회", exact: true }).click();
    await page
      .getByRole("heading", { name: "매출의 흐름, 운영의 다음 단계." })
      .waitFor();
    await page.screenshot({
      path: "docs/admin-previews/overview-mobile.png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    await page.getByRole("button", { name: "관리자 메뉴 열기" }).click();
    await page
      .getByRole("button", { name: "바이어 · 회원 심사", exact: true })
      .click();
    await page.getByRole("button", { name: "Test Buyer 상세 보기" }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "메뉴 닫기 배경" }).count(),
      0,
    );
  } finally {
    await page.close();
  }
});
test("operational list failure never masquerades as an empty successful list", async () => {
  const page = await browser.newPage();
  await setup(page, { failPage: true });
  try {
    await page.goto(base + "/admin?tab=orders");
    await page.getByRole("alert").waitFor();
    assert.match(
      await page.getByRole("alert").innerText(),
      /불러오지 못했습니다/,
    );
    assert.equal(
      await page
        .getByText("조건에 맞는 주문이 없습니다.", { exact: true })
        .count(),
      0,
    );
  } finally {
    await page.close();
  }
});

test("shipping failures keep input and retry uses the guarded server operation", async () => {
  const page = await browser.newPage();
  const calls = await setup(page, { failSave: true });
  try {
    await page.goto(base + "/admin?tab=orders");
    await page.getByLabel("TEST-ORDER-1 배송 상태").selectOption("shipped");
    const dialog = page.getByRole("dialog", { name: "배송 정보 입력" });
    await dialog.getByRole("textbox").fill("EJ123456789JP");
    await dialog
      .getByRole("button", { name: "배송 정보 저장", exact: true })
      .click();
    await dialog.getByRole("alert").waitFor();
    assert.equal(
      await dialog.getByRole("textbox").inputValue(),
      "EJ123456789JP",
    );
    await dialog
      .getByRole("button", { name: "배송 정보 저장", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok(
      calls.some(
        (c) =>
          c.p_expected_status === "processing" &&
          c.p_tracking === "EJ123456789JP",
      ),
    );
  } finally {
    await page.close();
  }
});

test('Japanese staff can use every admin area, preserve drafts while switching and keep their preference',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1050}});await setup(page);await page.addInitScript(()=>localStorage.setItem('welmes-admin-language:00000000-0000-0000-0000-000000000001','ja'));
 try{
 await page.goto(base+'/admin');await page.getByRole('heading',{name:'売上と運営状況を、ひと目で。'}).waitFor();
 assert.equal(await page.locator('.admin-console').getAttribute('lang'),'ja');
 assert.equal(await page.evaluate(()=>localStorage.getItem('welmes-lang')),'en');
 await page.screenshot({path:'docs/admin-previews/overview-ja-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'事業者審査',exact:false}).click();await page.getByRole('button',{name:'Test Buyer の詳細を見る'}).click();const buyerDialog=page.getByRole('dialog',{name:'バイヤー詳細'});await buyerDialog.waitFor();
 await buyerDialog.getByRole('button',{name:'事業者情報の補足・修正を依頼'}).click();
 await buyerDialog.getByLabel('追加の案内（選択した送信言語で入力）').fill('書類の住所をご確認ください。');
 await buyerDialog.getByLabel('管理画面の言語').selectOption('ko');assert.equal(await page.getByRole('dialog',{name:'바이어 상세'}).getByLabel('추가 안내 (선택한 발송 언어로 입력)').inputValue(),'書類の住所をご確認ください。');
 await page.keyboard.press('Escape');await page.getByLabel('관리자 언어').selectOption('ja');
 await page.getByRole('button',{name:'受注・出荷',exact:true}).click();await page.getByLabel('注文 TEST-ORDER-1 の出荷状況').waitFor();const statusOptions=await page.getByLabel('注文 TEST-ORDER-1 の出荷状況').locator('option').allTextContents();assert.deepEqual(statusOptions.map(t=>t.trim()),['出荷準備','配送中']);await page.getByRole('button',{name:'注文 TEST-ORDER-1 の詳細'}).click();await page.getByRole('dialog',{name:'注文 TEST-ORDER-1'}).waitFor();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'商品・在庫',exact:true}).click();await page.getByRole('button',{name:'商品を追加',exact:true}).click();await page.getByRole('dialog',{name:'商品を編集'}).waitFor();await page.getByText('商品名（英語）*',{exact:false}).waitFor();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'入金確認',exact:true}).click();await page.getByRole('heading',{name:'銀行振込・入金照合'}).waitFor();
 await page.getByRole('button',{name:'お問い合わせ',exact:true}).click();await page.getByRole('searchbox',{name:'お問い合わせ検索'}).waitFor();
 await page.getByRole('link',{name:'仕入先・発注・精算',exact:true}).click();await page.getByRole('button',{name:'仕入先を追加',exact:true}).click();await page.getByText('ブランド名・会社名 *',{exact:true}).waitFor();
 assert.equal(await page.locator('.admin-console').innerText().then(t=>/[가-힣]/u.test(t.replaceAll('한국어','').replaceAll(profile.representative,''))),false);
 await page.reload();await page.getByLabel('管理画面の言語').waitFor();assert.equal(await page.getByLabel('管理画面の言語').inputValue(),'ja');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'/admin');await page.getByRole('heading',{name:'売上と運営状況を、ひと目で。'}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:'docs/admin-previews/overview-ja-mobile.png',fullPage:true});
 }finally{await page.close();}
});
const traffic={generated_at:'2026-10-02T10:00:00Z',start:'2026-09-03T15:00:00Z',end:'2026-10-02T10:00:00Z',first_seen:'2026-07-01T00:00:00Z',previous_sessions:60,summary:{sessions:100,organic:40,ai:12,unknown:30,unknown_country:2,pageviews:220,applications:5,inquiries:7},daily:[{day:'2026-10-01',sessions:45,organic:15,ai:7},{day:'2026-10-02',sessions:55,organic:25,ai:5}],countries:[{key:'JP',sessions:70,applications:4},{key:'KR',sessions:30,applications:1}],channels:[{key:'organic_search',sessions:40,applications:2},{key:'ai_referral',sessions:12,applications:1}],sources:[{key:'chatgpt.com',channel:'ai_referral',sessions:12},{key:'www.google.com',channel:'organic_search',sessions:40}],landings:[{key:'/products/167',sessions:80,applications:5}],languages:[{key:'en',sessions:70},{key:'ja',sessions:30}],devices:[{key:'mobile',sessions:70},{key:'desktop',sessions:30}],campaigns:[{key:'smily_launch',source:'newsletter',medium:'email',sessions:15,applications:1}],funnel:[{key:'product_gate',sessions:30,events:35},{key:'registration_started',sessions:12,events:12}],facets:{countries:['JP','KR']},search_imports:[{id:1,created_at:'2026-10-02T00:00:00Z',start_date:'2026-09-01',end_date:'2026-09-30',dimension:'page',row_count:1,rows:[{label:'https://www.welmes.business/',clicks:10,impressions:100,position:2}]}]};
test('traffic analysis separates real acquisition, filters, AI referrals, official search imports and measurement limits',async()=>{
 const page=await browser.newPage();const calls=await setup(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{await page.goto(base+'/admin?tab=traffic');await page.getByRole('heading',{name:'바이어가 찾아오는 경로를 이해하세요.'}).waitFor();await page.getByText('수집 서버 중지',{exact:true}).waitFor();await page.getByText('AI 추천 세션',{exact:true}).waitFor();await page.screenshot({path:'docs/admin-previews/traffic-ko-desktop.png',fullPage:true});
 await page.getByLabel('접속 국가',{exact:true}).selectOption('JP');await page.waitForFunction(()=>document.querySelector('select')!==null);await page.getByRole('tab',{name:'국가 · 채널 · AI',exact:true}).click();await page.getByRole('heading',{name:'확인된 AI 추천 출처',exact:true}).waitFor();assert.ok(await page.getByText('chatgpt.com',{exact:true}).count());
 await page.getByRole('tab',{name:'검색 성과',exact:true}).click();await page.getByRole('heading',{name:'공식 검색 성과 CSV 가져오기',exact:true}).waitFor();await page.getByLabel('내보내기 시작일').fill('2026-09-01');await page.getByLabel('내보내기 종료일').fill('2026-09-30');await page.locator('input[type=file]').setInputFiles({name:'Pages.csv',mimeType:'text/csv',buffer:Buffer.from('Top pages,Clicks,Impressions,Position\nhttps://www.welmes.business/,10,100,2')});await page.getByRole('button',{name:'검증한 검색 성과 저장',exact:true}).click();await page.getByText('검색 성과를 저장했습니다.',{exact:true}).waitFor();assert.ok(calls.some(c=>c.p_rows?.[0]?.clicks===10));assert.ok(calls.some(c=>c.p_country==='JP'));
 await page.getByRole('tab',{name:'측정 기준 · 한계',exact:true}).click();await page.getByText('주문 매출 귀속은 아직 연결되지 않아 표시하지 않습니다.',{exact:false}).waitFor();await page.getByLabel('관리자 언어',{exact:true}).selectOption('ja');await page.getByRole('tab',{name:'国・流入経路・AI',exact:true}).click();await page.getByRole('heading',{name:'確認できたAI経由の流入元',exact:true}).waitFor();await page.getByRole('tab',{name:'流入サマリー',exact:true}).click();await page.screenshot({path:'docs/admin-previews/traffic-ja-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:'docs/admin-previews/traffic-ja-mobile.png',fullPage:true});assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
test('traffic errors never show fabricated zero metrics; a truly empty connected dataset explains collection start',async()=>{
 for(const options of [{failTraffic:true},{emptyTraffic:true}]){const page=await browser.newPage();await setup(page,options);try{await page.goto(base+'/admin?tab=traffic');if(options.failTraffic){await page.getByRole('alert').getByText('유입 분석 데이터를 불러오지 못했습니다.').waitFor();assert.equal(await page.getByText('방문 세션',{exact:true}).count(),0);}else{await page.getByRole('heading',{name:'아직 이 기간의 방문 데이터가 없습니다.'}).waitFor();await page.getByText('과거 방문 기록을 복원하거나 가상 수치를 채우지 않습니다.',{exact:false}).waitFor();}}finally{await page.close();}}
});
