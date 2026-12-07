import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  attribution,
  safePage,
  safeTag,
  parseTrafficEvent,
  excludedAgent,
} from "../src/lib/traffic.ts";
import {
  parseSearchCsv,
  searchTotals,
  percentage,
} from "../src/lib/trafficReporting.ts";
import { collectTraffic } from "../api/traffic.ts";
const session = "00000000-0000-4000-8000-000000000001";
const event = (id = 1, extra = {}) => ({
  session_id: session,
  event_id: `10000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  event: "page_view",
  page: "/",
  language: "en",
  device: "desktop",
  attribution: attribution("", "https://www.google.co.jp/search?q=secret"),
  ...extra,
});
test("traffic attribution distinguishes tags, AI, organic, social and dark traffic without retaining personal data", () => {
  for (const [query, ref, channel, source] of [
    ["?gclid=SECRET", "", "paid_search", "google"],
    ["?msclkid=SECRET", "", "paid_search", "bing"],
    [
      "?fbclid=SECRET",
      "https://facebook.com/post/123",
      "social",
      "facebook.com",
    ],
    [
      "?utm_source=meta&utm_medium=paid_social&utm_campaign=launch",
      "https://google.com",
      "paid_social",
      "meta",
    ],
    [
      "?utm_source=newsletter&utm_medium=email",
      "https://chatgpt.com",
      "email",
      "newsletter",
    ],
    ["", "https://chatgpt.com/c/private", "ai_referral", "chatgpt.com"],
    [
      "",
      "https://www.perplexity.ai/search/private",
      "ai_referral",
      "www.perplexity.ai",
    ],
    [
      "",
      "https://gemini.google.com/app/private",
      "ai_referral",
      "gemini.google.com",
    ],
    [
      "",
      "https://www.google.com/search?q=private",
      "organic_search",
      "www.google.com",
    ],
    ["", "https://www.linkedin.com/feed", "social", "www.linkedin.com"],
    [
      "",
      "https://business.example/catalog?email=private",
      "referral",
      "business.example",
    ],
    ["", "", "direct_unknown", "unknown"],
    ["", "https://www.welmes.business/products", "direct_unknown", "unknown"],
    [
      "",
      "https://chatgpt.com.evil.example/",
      "referral",
      "chatgpt.com.evil.example",
    ],
  ]) {
    const r = attribution(query, ref);
    assert.equal(r.channel, channel);
    assert.equal(r.source, source);
    assert.equal(JSON.stringify(r).includes("SECRET"), false);
    assert.equal(JSON.stringify(r).includes("private"), false);
  }
  assert.equal(safeTag("private@example.com"), "");
  assert.equal(safeTag("https://example.com"), "");
  assert.equal(safeTag("phone 07023010090"), "");
  assert.equal(safeTag("phone_07023010090"),"");assert.equal(safeTag("123.123.123.123"),"");
  assert.equal(attribution("","http://192.168.1.1/private").referrer_host,"");
  assert.equal(safeTag("launch_2026-10"), "launch_2026-10");
});
test("only safe public paths and fixed metrics are accepted; auth, admin, query and form content are excluded", () => {
  assert.equal(
    safePage("/ja/products/123/example?email=private#token"),
    " /products/123".trim(),
  );
  for (const p of [
    "/admin",
    "/ja/admin",
    "/reset-password",
    "/account",
    "/checkout",
    "/partners/apply",
    "/partners/dashboard",
    "/ja/partners/earnings",
    "/support/person@example.com",
    "/%2Fadmin",
    "//evil.example",
    "/products/123/個人",
  ]) {
    assert.equal(safePage(p), null, p);
  }
  assert.equal(
    parseTrafficEvent(event()).attribution.channel,
    "organic_search",
  );
  assert.equal(parseTrafficEvent(event(1, { event: "purchase" })), null);
  assert.equal(parseTrafficEvent(event(1, { session_id: "evil" })), null);
  assert.equal(
    parseTrafficEvent(
      event(1, {
        attribution: {
          ...event().attribution,
          referrer_host: "example.com/path?secret",
        },
      }),
    ),
    null,
  );
  for (const ua of [
    "Googlebot/2.1",
    "HeadlessChrome",
    "GPTBot",
    "curl/8.0",
    "facebookexternalhit",
  ])
    assert.ok(excludedAgent(ua));
  assert.equal(excludedAgent("Mozilla/5.0 Chrome/124.0 Safari/537.36"), false);
});
test("Search Console CSV preserves quoted values, validates property and computes weighted position without mixing dimensions", () => {
  const rows = parseSearchCsv(
    "\ufeffTop pages,Clicks,Impressions,CTR,Position\r\nhttps://www.welmes.business/,10,100,10%,2\r\nhttps://www.welmes.business/ja,20,200,10%,5",
    "page",
  );
  assert.deepEqual(searchTotals(rows), {
    clicks: 30,
    impressions: 300,
    ctr: 10,
    position: 4,
  });
  assert.equal(percentage(0, 0), null);
  assert.equal(
    parseSearchCsv(
      '上位のクエリ,クリック数,表示回数,掲載順位\n"japan, wholesale",1,5,2',
      "query",
    )[0].label,
    "japan, wholesale",
  );
  for (const csv of [
    "Top pages,Clicks,Impressions,Position\nhttps://evil.example/,1,2,1",
    "Top pages,Clicks,Impressions,Position\nhttps://welmes.business/?email=secret,1,2,1",
    "Top pages,Clicks,Impressions,Position\nhttps://welmes.business/,3,2,1",
    "Top pages,Clicks,Impressions,Position\nhttps://welmes.business/,1,2,NaN",
    "Top pages,Clicks,Impressions,Position\nhttps://welmes.business/,1,2,1\nhttps://welmes.business/,1,2,1",
    "Top pages,Clicks,Impressions,Position\nhttps://welmes.business/,,2,1",
  ])
    assert.throws(() => parseSearchCsv(csv, "page"));
});
test("collector fails closed when inactive, cross-site, oversize, unverified conversion or browser privacy signals", async () => {
  const env = { TRAFFIC_ANALYTICS_ENABLED: "1" };
  const req = (headers = {}, body = event()) =>
    new Request("https://www.welmes.business/api/traffic", {
      method: "POST",
      headers: {
        origin: "https://www.welmes.business",
        "Content-Type": "application/json",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  assert.equal((await collectTraffic(req(), {})).status, 503);
  assert.equal(
    (await collectTraffic(req({ origin: "https://evil.example" }), env)).status,
    403,
  );
  assert.equal((await collectTraffic(req({ dnt: "1" }), env)).status, 204);
  assert.equal(
    (await collectTraffic(req({ "sec-gpc": "1" }), env)).status,
    204,
  );
  assert.equal(
    (await collectTraffic(req({ "user-agent": "Googlebot" }), env)).status,
    204,
  );
  assert.equal(
    (await collectTraffic(req({}, "x".repeat(5000)), env)).status,
    413,
  );
  assert.equal((await collectTraffic(req({}, "not JSON"), env)).status, 400);
  assert.equal(
    (await collectTraffic(req({}, event(1, { page: "/admin" })), env)).status,
    400,
  );
});
test("database acquisition is immutable, events retry safely, admin-only reports filter accurately and imports replace snapshots", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon;create role authenticated;create role service_role;create schema auth;create function auth.uid() returns uuid language sql as $$select '${session}'::uuid$$;create function public.is_admin() returns boolean language sql as $$select coalesce(current_setting('test.admin',true),'false')='true'$$;`,
    );
    await db.exec(
      readFileSync(
        new URL(
          "../supabase/migrations/20261012_traffic_analytics.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const languageMigration=readFileSync(new URL('../supabase/migrations/20261101_traffic_language_filters.sql',import.meta.url),'utf8');
    await db.exec(languageMigration);
    await db.exec(languageMigration);
    await assert.rejects(
      db.query("select admin_traffic_snapshot(30)"),
      /ADMIN_REQUIRED/,
    );
    await assert.rejects(
      db.query(
        "select admin_import_search_console(current_date,current_date,'query','[]')",
      ),
      /ADMIN_REQUIRED/,
    );
    await db.exec("set test.admin='true'");
    const empty=(await db.query('select admin_traffic_snapshot(7) as data')).rows[0].data;
    assert.equal(empty.first_seen,null);assert.equal(empty.coverage_start,null);
    await db.exec("set test.admin='false'");
    const put = async (e, country = "JP", conversion = null) =>
      db.query("select record_traffic_event($1::jsonb,$2,$3)", [
        JSON.stringify(e),
        country,
        conversion,
      ]);
    await put(event());
    await put(event());
    await put(
      event(2, {
        attribution: attribution("?utm_source=email&utm_medium=email", ""),
      }),
      "KR",
    );
    assert.equal(
      (await db.query("select count(*) from traffic_events")).rows[0].count,
      2,
    );
    const s = (await db.query("select * from traffic_sessions")).rows[0];
    assert.equal(s.country, "JP");
    assert.equal(s.channel, "organic_search");
    assert.equal(s.source, "www.google.co.jp");
    await assert.rejects(
      put(event(3, { event: "application_submitted" })),
      /VERIFIED_CONVERSION_REQUIRED/,
    );
    await put(
      event(3, { event: "application_submitted" }),
      "JP",
      "conversion-1",
    );
    await put(
      event(4, { event: "application_submitted" }),
      "JP",
      "conversion-1",
    );
    await put(
      event(5, {
        session_id: "00000000-0000-4000-8000-000000000002",
        attribution: attribution("", "https://chatgpt.com"),
      }),
      "US",
    );
    await db.exec("set test.admin='true'");
    let result = (await db.query("select admin_traffic_snapshot(7) as data"))
      .rows[0].data;
    assert.equal(result.summary.sessions, 2);
    assert.equal(result.summary.organic, 1);
    assert.equal(result.summary.ai, 1);
    assert.equal(result.summary.applications, 1);
    assert.equal(result.summary.pageviews, 3);
    assert.equal(result.daily.length, 7);
    assert.equal(result.landings[0].sessions, 2);
    result = (
      await db.query(
        "select admin_traffic_snapshot(7,'JP','organic_search','en') as data",
      )
    ).rows[0].data;
    assert.equal(result.summary.sessions, 1);
    assert.equal(result.summary.applications, 1);
    assert.deepEqual(result.facets.countries, ["JP", "US"]);
    for (const language of ['fil','zh-TW']) {
      await db.exec("set test.admin='false'");
      await assert.rejects(db.query('select admin_traffic_snapshot(7,\'\',\'\',$1)',[language]),/ADMIN_REQUIRED/);
      await db.exec("set test.admin='true'");
      await db.query('insert into traffic_sessions(id,country,language,device,channel,source,medium,campaign,referrer_host,evidence,landing) values($1,\'TW\',$2,\'mobile\',\'direct_unknown\',\'\',\'\',\'\',\'\',\'unknown\',\'/wholesale\')',[language==='fil'?'00000000-0000-4000-8000-000000000003':'00000000-0000-4000-8000-000000000004',language]);
      const filtered=(await db.query('select admin_traffic_snapshot(7,\'\',\'\',$1) as data',[language])).rows[0].data;
      assert.equal(filtered.summary.sessions,1);
      assert.deepEqual(filtered.languages.map(row=>row.key),[language]);
    }
    await assert.rejects(db.query("select admin_traffic_snapshot(7,'','','too-long')"),/INVALID_FILTER/);
    await db.exec("delete from traffic_sessions where id in ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004')");
    result = (await db.query("select admin_traffic_snapshot(7,'CN') as data"))
      .rows[0].data;
    assert.equal(result.summary.sessions, 0);
    assert.equal(result.summary.pageviews, 0);
    assert.deepEqual(result.countries, []);
    const search = [
      {
        label: "https://www.welmes.business/",
        clicks: 10,
        impressions: 100,
        position: 2,
      },
    ];
    await db.query(
      "select admin_import_search_console(current_date,current_date,'page',$1)",
      [JSON.stringify(search)],
    );
    await db.query(
      "select admin_import_search_console(current_date,current_date,'page',$1)",
      [JSON.stringify(search)],
    );
    assert.equal(
      (await db.query("select count(*) from search_console_imports")).rows[0]
        .count,
      1,
    );
    await assert.rejects(
      db.query(
        "select admin_import_search_console(current_date,current_date,'page',$1)",
        [
          JSON.stringify([
            { ...search[0], label: "https://welmes.business.evil.example/" },
          ]),
        ],
      ),
      /FOREIGN_SEARCH_PROPERTY/,
    );
    await assert.rejects(
      db.query(
        "select admin_import_search_console(current_date,current_date,'page',$1)",
        [JSON.stringify([search[0], search[0]])],
      ),
      /DUPLICATE_SEARCH_ROW/,
    );
    await db.exec(
      "update traffic_sessions set started_at=now()-interval '91 days' where country='US';select purge_traffic_analytics();",
    );
    assert.equal(
      (await db.query("select count(*) from traffic_sessions")).rows[0].count,
      1,
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from traffic_events"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select * from traffic_sessions"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select record_traffic_event($1::jsonb,$2,$3)", [
        JSON.stringify(event(99)),
        "JP",
        null,
      ]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
test("server recomputes channels from retained evidence instead of accepting a forged client classification", () => {
  const e = event();
  assert.equal(
    parseTrafficEvent({
      ...e,
      attribution: { ...e.attribution, channel: "ai_referral" },
    }),
    null,
  );
  assert.equal(
    parseTrafficEvent(
      event(1, {
        attribution: attribution(
          "?gclid=secret&utm_source=email&utm_medium=email",
          "",
        ),
      }),
    ).attribution.channel,
    "paid_search",
  );
});
test("server verifies saved conversions, excludes authenticated admins and uses only edge country rather than client geography", async () => {
  const original = globalThis.fetch;
  const writes = [];
  let admin = false,
    submitted = true,
    inquiry = true;
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    let data;
    if (url.pathname === "/auth/v1/user")
      data = { id: session, email: "private@example.test" };
    else if (url.pathname === "/rest/v1/members")
      data = [
        {
          id: session,
          is_admin: admin,
          application_state: submitted ? "submitted" : "draft",
          application_revision: 2,
          submitted_at: new Date().toISOString(),
        },
      ];
    else if (url.pathname === "/rest/v1/support_messages")
      data = inquiry ? [{ id: "verified-message-1" }] : [];
    else if (url.pathname === "/rest/v1/traffic_metadata")
      data = [{ first_seen: null, last_seen: null }];
    else if (url.pathname === "/rest/v1/rpc/record_traffic_event") {
      writes.push(JSON.parse(init.body));
      data = null;
    } else throw Error("Unexpected network request " + url.pathname);
    return Response.json(data, { status: 200 });
  };
  const env = {
    TRAFFIC_ANALYTICS_ENABLED: "1",
    SUPABASE_URL: "https://example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-server-only-key",
  };
  const req = (kind, headers = {}) =>
    new Request("https://www.welmes.business/api/traffic", {
      method: "POST",
      headers: {
        origin: "https://www.welmes.business",
        "Content-Type": "application/json",
        "x-vercel-ip-country": "KR",
        authorization: "Bearer TEST",
        ...headers,
      },
      body: JSON.stringify({
        ...event(99),
        event: kind,
        country: "US",
        email: "private@example.test",
      }),
    });
  try {
    assert.equal(
      (await collectTraffic(req("application_submitted"), env)).status,
      204,
    );
    assert.equal(writes.length, 1);
    assert.equal(writes[0].p_country, "KR");
    assert.equal(writes[0].p_conversion.length, 64);
    assert.equal(
      JSON.stringify(writes).includes("private@example.test"),
      false,
    );
    assert.equal(
      JSON.stringify(writes).includes("test-server-only-key"),
      false,
    );
    submitted = false;
    assert.equal(
      (await collectTraffic(req("application_submitted"), env)).status,
      403,
    );
    assert.equal(writes.length, 1);
    assert.equal(
      (await collectTraffic(req("inquiry_submitted"), env)).status,
      204,
    );
    inquiry = false;
    assert.equal(
      (await collectTraffic(req("inquiry_submitted"), env)).status,
      403,
    );
    assert.equal(
      (
        await collectTraffic(
          req("application_submitted", { authorization: "" }),
          env,
        )
      ).status,
      401,
    );
    admin = true;
    assert.equal((await collectTraffic(req("page_view"), env)).status, 204);
    assert.equal(writes.length, 2);
    const health = await collectTraffic(
      new Request("https://www.welmes.business/api/traffic", {
        headers: { authorization: "Bearer TEST" },
      }),
      env,
    );
    assert.equal(health.status, 200);
    assert.equal((await health.json()).enabled, true);
  } finally {
    globalThis.fetch = original;
  }
});
