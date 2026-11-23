import test from 'node:test';
import assert from 'node:assert/strict';
import { querySignals, summarizeSearch, growthDecision } from '../scripts/lib/seo-growth-measurement.mjs';
test('brand and buying intent are independent; hidden search queries are never called nonbrand',()=>{
  assert.equal(querySignals('WELMES wholesale',['KOSE']).classification,'company');
  assert.deepEqual(querySignals('KOSE wholesale',['KOSE']),{company:false,brand:true,b2b:true,classification:'supplier_brand'});
  assert.equal(querySignals('Japanese skincare wholesale',['KOSE']).classification,'nonbrand_b2b');
  assert.equal(querySignals('Where can I buy this?',['KOSE']).classification,'unclassified');
  for(const query of ['일본 화장품 도매','mỹ phẩm bán sỉ','kosmetik grosir','kosmetiko pakyawan','เครื่องสำอางขายส่ง','cosméticos al por mayor','cosmétiques en gros'])assert.equal(querySignals(query).b2b,true,query);
  const summary=summarizeSearch({start:'2026-10-01',end:'2026-10-15',totals:{clicks:27,impressions:260},reports:{query:{rows:[{label:'welmes',clicks:7,impressions:82}]}}},[]);
  assert.equal(summary.clicksNotAttributedToVisibleQueries,20);assert.equal(summary.visibleB2BQueries.length,0);
});
test('short windows, missing index coverage and tiny buyer samples cannot trigger expansion',()=>{
  const baseline={publishedDate:'2026-10-18',cutoff:'2026-11-20',indexed:11,inspected:11,cohortClicks:20,inquirySessions:2,applicationSessions:0};
  assert.equal(growthDecision({...baseline,indexed:2}).stage,'improve_discovery');
  assert.equal(growthDecision({...baseline,cutoff:'2026-10-25'}).stage,'collect_post_change_data');
  assert.equal(growthDecision({...baseline,cohortClicks:3}).stage,'improve_search_reach');
  assert.equal(growthDecision({...baseline,inquirySessions:0}).stage,'review_buyer_conversion');
  const review=growthDecision(baseline);assert.equal(review.stage,'review_expansion_candidates');assert.equal(review.expand,false);
});
