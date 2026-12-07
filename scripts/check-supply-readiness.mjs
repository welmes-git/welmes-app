import fs from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { SNAPSHOT_MAX_AGE_MS, validatePublicCatalogSnapshot } from '../server/catalog.mjs';
import { validateGtin } from './audit-product-data.mjs';

export function reviewSnapshot(snapshot, evidence=[], now=Date.now()) {
  const generated=Date.parse(snapshot.generatedAt);
  // Validate the stored structure at generation; report expiration separately.
  validatePublicCatalogSnapshot(snapshot,{now:generated});
  if(!Number.isFinite(now)||generated>now+60000||!snapshot.products.length) throw new Error('Invalid snapshot date or empty catalog');
  const expires=generated+SNAPSHOT_MAX_AGE_MS;
  const candidates=snapshot.products.filter(row=>row.stock===50);
  const known=new Map(candidates.map(p=>[p.id,p]));
  const classifications=new Map();
  for(const item of evidence){
    const row=known.get(item.product_id);
    if(!row || classifications.has(row.id) || !['verified_default','physical'].includes(item.basis) ||
      !row.updated_at || item.row_updated_at!==row.updated_at || !item.reference?.trim() || !item.reviewer?.trim() ||
      !(Date.parse(item.checked_at)<=now && Date.parse(item.checked_at)>=Date.parse(row.updated_at)) ||
      !(Date.parse(item.valid_until)>now) || (item.basis==='physical'&&item.observed_units!==50))
      throw new Error('Evidence requires a unique current candidate, matching revision, dated review and source');
    classifications.set(row.id,item.basis);
  }
  const count=basis=>[...classifications.values()].filter(x=>x===basis).length;
  const jan={}; const identifiers=new Map();
  for(const product of snapshot.products){
    const state=validateGtin(product.jan);jan[state]=(jan[state]||0)+1;
    if(product.jan)identifiers.set(product.jan,(identifiers.get(product.jan)||0)+1);
  }
  const status=now>expires?'expired':expires-now<=7*86400000?'renew':'current';
  return {generatedAt:snapshot.generatedAt,expiresAt:new Date(expires).toISOString(),status,products:snapshot.products.length,
    stock50:candidates.length,verifiedDefault:count('verified_default'),verifiedPhysical50:count('physical'),unresolved:candidates.length-classifications.size,
    jan,duplicateIdentifierGroups:[...identifiers.values()].filter(n=>n>1).length,
    examples:candidates.slice(0,3).map(p=>({id:p.id,legacyStockBefore:p.stock,legacyStockAfter:p.stock,classification:classifications.get(p.id)||'review',policyChange:null})),
    plannedPolicyFields:['supply_type','availability','order_policy','available_units','online_limit','valid_until','evidence'],
    writes:0,optionChanges:0,priceChanges:0,orderChanges:0,cartChanges:0};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);const i=args.indexOf('--evidence');
  if(args.some((x,j)=>x!=='--check' && x!=='--evidence' && !(i>=0&&j===i+1))) throw new Error('Usage: [--check] [--evidence reviewed.json]');
  const snapshot=JSON.parse(gunzipSync(await fs.readFile(new URL('../server/data/public-catalog-snapshot.json.gz',import.meta.url))));
  const report=reviewSnapshot(snapshot,i<0?[]:JSON.parse(await fs.readFile(args[i+1],'utf8')));
  console.log(JSON.stringify(report,null,2));
  if(args.includes('--check') && report.status!=='current')process.exitCode=1;
}
