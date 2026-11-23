import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { queryDatabase } from './lib/supabase-management.mjs';

// A scoped, repeat-safe registration. Never replace a pre-existing JAN or brand product.
const { product } = JSON.parse(await fs.readFile('docs/sun-flore/product.json', 'utf8'));
assert.equal(product.jan, '4595434919012');
assert.equal(product.brand, 'SUN FLORE');
assert.equal(product.images.length, 6);
assert.equal(new Set(product.images).size, 6);
assert.equal(product.wholesale_price, null);
assert.equal(product.original_price, null);
assert.equal(product.stock, 0);
assert.equal(product.set_options, null);
assert.ok(product.tags.includes('quote-only'));
const janDigits = [...product.jan].map(Number);
assert.equal((10 - janDigits.slice(0, 12).reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10) % 10, janDigits[12]);
assert.equal(Object.keys(product.name_i18n).length, 12);
assert.equal(Object.keys(product.description_i18n).length, 12);
for (const [language, block] of Object.entries(product.description_i18n)) {
  assert.ok(product.name_i18n[language].includes('280ml'));
  for (const section of ['overview', 'size', 'spec', 'shipping']) assert.ok(block[section]?.trim());
  assert.ok(block.spec.includes(product.jan));
}
const existing = await queryDatabase("select id,name,jan from public.products where jan='4595434919012' or brand='SUN FLORE'");
if (existing.length) throw Error('Product already exists; inspect instead of overwriting: ' + JSON.stringify(existing));
if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ dryRun: true, name: product.name, jan: product.jan, images: product.images.length, locales: 13, quoteOnly: true }));
} else {
  const literal = value => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
  const columns = Object.keys(product);
  assert.ok(columns.every(key => /^[a-z_][a-z0-9_]*$/.test(key)));
  const list = columns.map(key => '"' + key + '"').join(',');
  const locales = ['ja', ...Object.keys(product.name_i18n)];
  const result = await queryDatabase(`begin;
    set local lock_timeout='5s';
    lock table public.products in share row exclusive mode;
    do $$begin if exists(select 1 from public.products where jan='4595434919012' or brand='SUN FLORE') then raise exception 'SUN_FLORE_ALREADY_EXISTS';end if;end$$;
    insert into public.products (${list}) select ${list} from jsonb_populate_record(null::public.products,${literal(product)});
    update public.products p set seo_locale_review=jsonb_build_object('version',2,'locales',${literal(locales)},'nameState',p.name_i18n_status,'descriptionState',p.description_i18n_status,'sourceHash',public.product_seo_source_hash(p)) where p.jan='4595434919012' and p.brand='SUN FLORE';
    select id,name,brand,jan,status,image,images,wholesale_price,stock,seo_slug,public.product_seo_readiness(p) as seo_languages from public.products p where p.jan='4595434919012' and p.brand='SUN FLORE';
    commit;`);
  assert.equal(result.length, 1);
  assert.equal(result[0].seo_languages.length, 13);
  await fs.writeFile('output/sun-flore-2026-10-26/registration.json', JSON.stringify({ registeredAt: new Date().toISOString(), products: result }, null, 2) + '\n');
  console.log(JSON.stringify(result));
}
