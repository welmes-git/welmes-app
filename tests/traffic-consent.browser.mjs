import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const base = "http://127.0.0.1:4214";
let server, browser;
before(async () => {
  server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "4214",
      "--strictPort",
    ],
    {
      env: { ...process.env, VITE_TRAFFIC_ANALYTICS_ENABLED: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timeout")), 15000);
    server.stdout.on("data", (d) => {
      if (String(d).includes("127.0.0.1:4214")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.kill("SIGTERM");
});
async function setup(
  context,
  { choice = null, privacy = false, fail = false, sitePreference = true } = {},
) {
  await context.addInitScript(
    ({ choice, privacy, sitePreference }) => {
      if (sitePreference) localStorage.setItem("welmes-lang", "en");
      if (choice) localStorage.setItem("welmes-analytics-choice", choice);
      Object.defineProperty(navigator, "webdriver", { get: () => false });
      if (privacy)
        Object.defineProperty(navigator, "globalPrivacyControl", {
          get: () => true,
        });
    },
    { choice, privacy, sitePreference },
  );
  await context.route("**/*.supabase.co/**", (route) => {
    const url = route.request().url();
    let body = [];
    if (url.includes("/auth/")) body = { user: null, session: null };
    if (url.includes("catalog_facets"))
      body = {
        total: 0,
        brands: [],
        categories: [],
        price_min: 0,
        price_max: 0,
      };
    if (url.includes("catalog_page") || url.includes("catalog_list"))
      body = { total: 0, items: [] };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  const events = [];
  await context.route("**/api/traffic", (route) => {
    if (route.request().method() === "POST")
      events.push(route.request().postDataJSON());
    return route.fulfill({ status: fail ? 503 : 204 });
  });
  return events;
}
test("no tracking before consent, rejection keeps browsing and signup working, and settings can reopen", async () => {
  const context = await browser.newContext();
  const events = await setup(context);
  const page = await context.newPage();
  try {
    await page.goto(base + "/buying-guide?utm_source=email&utm_medium=email");
    await page.getByRole("button", { name: "Reject", exact: true }).waitFor();
    assert.equal(events.length, 0);
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await page.goto(base + "/register");
    await page.locator("#signup-email").waitFor();
    assert.equal(events.length, 0);
    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem("welmes-analytics-choice"),
      ),
      "deny",
    );
    await page.goto(base + "/buying-guide");
    await page
      .getByRole("button", { name: "Analytics preferences", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Allow analytics", exact: true })
      .waitFor();
    assert.equal(events.length, 0);
  } finally {
    await context.close();
  }
});
test("allowed navigation retains acquisition, removes secrets, renews idle sessions and withdrawal stops collection", async () => {
  const context = await browser.newContext();
  const events = await setup(context);
  const page = await context.newPage();
  try {
    await page.goto(
      base +
        "/buying-guide?utm_source=newsletter&utm_medium=email&utm_campaign=launch&email=private@example.test&gclid=SECRET",
    );
    const firstRequest = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/traffic") && r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Allow analytics", exact: true })
      .click();
    await page.waitForFunction(
      () => sessionStorage.getItem("welmes-analytics-session") !== null,
    );
    await firstRequest;
    const first = events[0];
    assert.equal(first.attribution.source, "newsletter");
    assert.equal(first.attribution.channel, "paid_search");
    assert.equal(JSON.stringify(events).includes("SECRET"), false);
    assert.equal(
      JSON.stringify(events).includes("private@example.test"),
      false,
    );
    const registrationRequest = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/traffic") && r.request().method() === "POST",
    );
    await page.goto(base + "/register");
    await page.locator("#signup-email").waitFor();
    await registrationRequest;
    assert.ok(events.some((e) => e.page === "/register"));
    assert.ok(events.every((e) => e.session_id === first.session_id));
    await page.evaluate(() => {
      const s = JSON.parse(sessionStorage.getItem("welmes-analytics-session"));
      s.last = Date.now() - 31 * 60000;
      sessionStorage.setItem("welmes-analytics-session", JSON.stringify(s));
    });
    const brandRequest = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/traffic") && r.request().method() === "POST",
    );
    await page.goto(base + "/brands");
    await brandRequest;
    assert.notEqual(events.at(-1).session_id, first.session_id);
    await page
      .getByRole("button", { name: "Analytics preferences", exact: true })
      .click();
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    const count = events.length;
    assert.equal(
      await page.evaluate(() =>
        sessionStorage.getItem("welmes-analytics-session"),
      ),
      null,
    );
    await page.goto(base + "/buying-guide");
    await page.getByRole("heading", { level: 1 }).waitFor();
    assert.equal(events.length, count);
  } finally {
    await context.close();
  }
});
test("GPC overrides prior approval; private routes and collection errors never block core forms", async () => {
  const context = await browser.newContext();
  const events = await setup(context, { choice: "allow", privacy: true });
  const page = await context.newPage();
  try {
    await page.goto(base + "/buying-guide");
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.goto(base + "/reset-password");
    assert.equal(events.length, 0);
  } finally {
    await context.close();
  }
  const failed = await browser.newContext();
  const sent = await setup(failed, { choice: "allow", fail: true });
  const p = await failed.newPage();
  try {
    const failedRequest = p.waitForResponse(
      (r) => r.url().endsWith("/api/traffic") && r.status() === 503,
    );
    await p.goto(base + "/register");
    await p.locator("#signup-email").fill("buyer@example.test");
    assert.equal(
      await p.locator("#signup-email").inputValue(),
      "buyer@example.test",
    );
    await failedRequest;
    assert.ok(sent.length > 0);
  } finally {
    await failed.close();
  }
});
test("enabled analytics hydrates SSR without mismatch for saved choices and shows language suggestion before consent", {skip:process.env.TEST_TRAFFIC_SSR_ENABLED!=='1'}, async () => {
  const ssr = spawn(process.execPath, ["server/preview.mjs"], {
    env: { ...process.env, PORT: "4215" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("SSR startup timeout")),
        10000,
      );
      ssr.stdout.on("data", (d) => {
        if (String(d).includes("SSR preview")) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    for (const choice of ["deny", "allow"]) {
      const context = await browser.newContext();
      await setup(context, { choice });
      const page = await context.newPage(),
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          /hydration|Hydration|Minified React error #418/.test(m.text())
        )
          errors.push(m.text());
      });
      try {
        await page.goto("http://127.0.0.1:4215/");
        await page
          .getByRole("button", { name: "Analytics preferences", exact: true })
          .waitFor();
        assert.equal(
          await page
            .getByRole("button", { name: "Allow analytics", exact: true })
            .count(),
          0,
        );
        await page
          .getByRole("button", { name: "Analytics preferences", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Allow analytics", exact: true })
          .waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    }
    const context = await browser.newContext({ locale: "ja-JP" });
    await setup(context, { sitePreference: false });
    const p = await context.newPage();
    try {
      await p.goto("http://127.0.0.1:4215/buying-guide");
      await p.getByLabel("Language suggestion", { exact: true }).waitFor();
      await p.waitForFunction(
        () =>
          document.querySelector("[data-welmes-language-suggestion]") &&
          !document.querySelector('[aria-label="Optional website analytics"]'),
      );
      await p.getByLabel("Dismiss language suggestion", { exact: true }).click();
      await p
        .getByRole("button", { name: "Allow analytics", exact: true })
        .waitFor();
    } finally {
      await context.close();
    }
  } finally {
    ssr.kill("SIGTERM");
  }
});
