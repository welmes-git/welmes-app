import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { sunFlorePricingCopy } from '../src/content/sunFlorePricingCopy.ts';

test('SUN FLORE set quotes use database totals, preserve mixed quantities and destination tax, and ignore client prices', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create table products(id bigint primary key,status text,wholesale_price integer,original_price integer,stock integer,set_options jsonb);
      create table tax_rules(id integer primary key,active boolean,effective_from date,ship_to text,priority integer,rate numeric,mode text,note_key text);
      create table smily_price_rules(product_id bigint primary key,reference_price integer,case_units integer,test_eligible boolean,test_enabled boolean,version text);
      create function catalog_can_see_prices() returns boolean language sql as $$select coalesce(current_setting('test.prices',true),'false')='true'$$;
      insert into tax_rules values(1,true,'2020-01-01','JP',1,0.1,'domestic_vat','domestic'),(2,true,'2020-01-01',null,2,0,'export_exempt','export');`);
    await db.exec(await fs.readFile('supabase/migrations/20261019_smily_order_price_rules.sql', 'utf8'));
    const packs = [[1, 8800], [3, 25500], [6, 49200], [12, 96000]];
    const options = packs.map(([units, total]) => ({ id: 'SUN_FLORE_' + units, unitsPerSet: units, wholesalePrice: total, originalPrice: 13000 * units }));
    await db.query("insert into products values(5997,'active',8800,13000,1000,$1)", [JSON.stringify(options)]);
    const line = (units, quantity = 1) => ({ product_id: 5997, set_option_id: 'SUN_FLORE_' + units, quantity, wholesalePrice: 1, unit_price: 1, discount: 99 });
    const quote = async (items, country = 'KR') => (await db.query('select quote_order($1,$2) q', [JSON.stringify(items), JSON.stringify({ countryCode: country })])).rows[0].q;
    await assert.rejects(() => quote([line(1)]), /MEMBER_NOT_APPROVED/);
    await db.exec("select set_config('test.prices','true',false)");
    for (const [units, total] of packs) {
      const exportQuote = await quote([line(units)]);
      assert.equal(exportQuote.subtotal, total);
      assert.equal(exportQuote.total_units, units);
      assert.equal(exportQuote.tax, 0);
      const domesticQuote = await quote([line(units)], 'JP');
      assert.equal(domesticQuote.total, Math.round(total * 1.1));
    }
    const mixed = await quote([line(1), line(3, 2), line(6), line(12)]);
    assert.equal(mixed.subtotal, 205000);
    assert.equal(mixed.total_units, 25);
    assert.equal((await quote([line(12, 10)])).subtotal, 960000);
    await assert.rejects(() => quote([{ ...line(1), set_option_id: 'SUN_FLORE_24' }]), /SET_OPTION_NOT_FOUND/);
    await assert.rejects(() => quote([line(1, 0)]), /INVALID_QUANTITY/);
  } finally { await db.close(); }
});

test('SUN FLORE option labels and wholesale terms are localized without internal prices or costs', () => {
  for (const language of ['en', 'ko', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'id', 'fil', 'es', 'fr', 'de', 'ru']) {
    const copy = sunFlorePricingCopy(language);
    assert.ok(copy.reference.includes('13,000'));
    assert.ok(!copy.reference.includes('14,300'));
    assert.ok(copy.bulk.includes('24'));
    assert.equal(Object.keys(copy.options).length, 4);
    assert.doesNotMatch(JSON.stringify(copy), /6,000|6000|8,800|8800|25,500|25500|49,200|49200|96,000|96000/);
  }
});
