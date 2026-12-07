import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { reviewSnapshot } from './check-supply-readiness.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path));
const source = 'supabase/migrations/20261018_smily_method_pricing.sql';

export function previewPilot() {
  const archive = read('server/data/public-catalog-snapshot.json.gz');
  const snapshot = JSON.parse(gunzipSync(archive));
  const catalog = reviewSnapshot(snapshot);
  const sql = read(source).toString();
  const drafts = json('src/data/smily-method/drafts.json');
  const prices = json('src/config/smilyPricing.json');
  const sun = json('docs/sun-flore/product.json').product;
  const eligible = [];
  const exceptions = [];
  for (const draft of [...drafts, sun]) {
    const rows = snapshot.products.filter(p => p.jan === draft.jan);
    const isSun = draft === sun;
    const rule = prices.find(p => p.jan === draft.jan);
    const token = "select id into v_id from public.products where jan='" + draft.jan + "'";
    const sqlBlock = sql.split(token)[1]?.split('select id into v_id from public.products')[0];
    const backed = isSun ? rows[0]?.id === 5997 : rule && rule.caseUnits === draft.caseQuantity &&
      sqlBlock?.includes('insert into public.product_supply(product_id,supplier_id,cost_price) values(v_id,v_supplier,') &&
      sqlBlock.includes('insert into public.smily_supplier_quote_lines');
    if (!backed || rows.length !== 1 || rows[0].brand !== draft.brand) {
      exceptions.push({jan:draft.jan, reason:'identity or supplier evidence requires review'});
      continue;
    }
    const p = rows[0];
    eligible.push({id:p.id, jan:p.jan, brand:p.brand, name:p.name_en || p.name,
      source:isSun ? 'SUN FLORE' : 'SMILY METHOD', previousStock:p.stock,
      pack:isSun ? [1,3,6,12] : [rule.caseUnits], trialEligible:rule?.testEligible ?? false,
      evidence:isSun ? '2026-10-26 registration and approved pricing record' : 'supplier quote + product_supply migration + unique JAN',
      stockBasis:isSun ? 'historical supplier lower bound' : 'owner-set initial value; physical reconciliation pending'});
  }
  const known = new Set(eligible.map(p=>p.id));
  const fifty = snapshot.products.filter(p=>p.stock===50);
  const separate = p=>p.status!=='active' || p.tags?.includes('quote-only');
  const config = json('docs/audit/evidence/2026-12-05/pilot-settings.json');
  const pilotIds = new Set(config.selectedProductIds);
  return {snapshotSHA256:createHash('sha256').update(archive).digest('hex'), generatedAt:snapshot.generatedAt,expiresAt:catalog.expiresAt,
    total:catalog.products, missingJan:catalog.jan.missing, duplicateJanGroups:catalog.duplicateIdentifierGroups,stock50:fifty.length,
    stock50Groups:{A:fifty.filter(p=>known.has(p.id)).length,B:catalog.verifiedPhysical50,C:catalog.verifiedDefault,
      D:fifty.filter(p=>!known.has(p.id)).length,E:fifty.filter(separate).length},
    scope:'A and D classify procurement identity; B, C and E are independent evidence flags. No live private policies, alternative offers or inventory ledger in snapshot.',
    qualified:eligible, exceptions, pilot:eligible.filter(p=>pilotIds.has(p.id)).map(p=>p.id),
    beforeAfter:{warehouseBalance:null,availability:'unknown',orderPolicy:config.orderPolicy,unitLimit:config.onlineLimitPiecesPerSkuPerOrder,reviewWeekdays:config.internalTargetWeekdays,optionPriceChanges:0,stockWrites:0,productionWrites:0}};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) console.log(JSON.stringify(previewPilot(),null,2));
