import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewSnapshot } from '../scripts/check-supply-readiness.mjs';
import { inquiryPack } from '../server/inquiry-pack.mjs';
const start='2026-12-03T08:13:53.356Z';
const snapshot={generatedAt:start,schemaVersion:1,products:[{id:8,stock:50,updated_at:start},{id:9,stock:50,updated_at:start},{id:11,stock:0}]};
test('public snapshot uses evidence scoped to the exact candidate and never changes stock or sale terms',()=>{
  const now=Date.parse(start)+86400000;
  const evidence={product_id:8,row_updated_at:start,basis:'physical',observed_units:50,reference:'Synthetic count',reviewer:'Fixture',checked_at:start,valid_until:new Date(now+86400000).toISOString()};
  const result=reviewSnapshot(snapshot,[evidence],now);
  assert.equal(result.verifiedPhysical50,1);assert.equal(result.verifiedDefault,0);assert.equal(result.unresolved,1);assert.equal(result.writes,0);
  for(const bad of [{...evidence,product_id:11},{...evidence,observed_units:20},{...evidence,valid_until:start}])assert.throws(()=>reviewSnapshot(snapshot,[bad],now));
  assert.throws(()=>reviewSnapshot(snapshot,[evidence,evidence],now));
  assert.equal(reviewSnapshot(snapshot,[],Date.parse(start)+26*86400000).status,'renew');
  assert.equal(reviewSnapshot(snapshot,[],Date.parse(start)+33*86400000).status,'expired');
});
test('inquiry accepts 1,080 units independently of the online cap and recomputes the total',()=>{
  assert.deepEqual(inquiryPack({optionId:'S2',quantity:40,unitsPerSet:27,totalUnits:1}),{optionId:'S2',unitsPerSet:27,totalUnits:1080});
  assert.deepEqual(inquiryPack({optionId:'S2',quantity:-1,unitsPerSet:27}),{});
});
