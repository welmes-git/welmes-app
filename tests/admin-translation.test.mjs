import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  formatAdminTranslation,
  resolveAdminLanguage,
  adminLanguageStorageKey,
} from "../src/lib/adminTranslation.ts";
const messages = JSON.parse(
  readFileSync(
    new URL("../src/locales/admin/ja.json", import.meta.url),
    "utf8",
  ),
);
test("Japanese admin messages preserve every interpolation and contain no Korean leftovers", () => {
  for (const [source, target] of Object.entries(messages)) {
    assert.ok(target.trim(), source);
    assert.equal(/[가-힣]/u.test(target), false, source);
    assert.deepEqual(
      (source.match(/\{\d+\}/g) || []).sort(),
      (target.match(/\{\d+\}/g) || []).sort(),
      source,
    );
  }
  assert.equal(
    formatAdminTranslation("ja", "결제 완료 주문액", [], messages),
    "決済済み注文金額",
  );
  assert.equal(formatAdminTranslation("ja", "{0}건", [17], messages), "17件");
  assert.equal(formatAdminTranslation("ko", "{0}건", [17], messages), "17건");
  assert.equal(
    formatAdminTranslation("ja", "constructor", [], messages),
    "constructor",
  );
  assert.equal(
    formatAdminTranslation("ja", "メーカー原文", [], messages),
    "メーカー原文",
  );
});
test("admin language validates preferences and uses the site language only as an initial default", () => {
  assert.equal(resolveAdminLanguage(null, "ja-JP"), "ja");
  assert.equal(resolveAdminLanguage("ko", "ja"), "ko");
  assert.equal(resolveAdminLanguage("ja", "en"), "ja");
  assert.equal(resolveAdminLanguage("invalid", "en"), "ko");
  assert.equal(resolveAdminLanguage("en", "ja"), "en");
  assert.notEqual(adminLanguageStorageKey('operator-a'),adminLanguageStorageKey('operator-b'));
});
