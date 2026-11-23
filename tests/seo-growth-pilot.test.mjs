import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { wholesaleBuyerIntent, wholesaleEnquiryDraft } from '../src/content/wholesaleBuyerIntent.ts';
import { matchingBuyerFact } from '../src/lib/buyerProductFacts.ts';
import { getWholesalePage, WHOLESALE_CATEGORIES } from '../src/lib/wholesale.ts';
import { categories } from '../src/data/products.ts';
const facts=JSON.parse(await fs.readFile(new URL('../src/data/buyerProductPilot.json',import.meta.url)));

test('buyer pages link to valid catalogue categories and a bounded enquiry context',()=>{
  for(const slug of [undefined,...WHOLESALE_CATEGORIES.map(x=>x.slug)]){
    const intent=wholesaleBuyerIntent(slug);
    assert.ok(intent.metaTitle.length<=70);
    assert.ok(intent.description.length<=160);
    assert.ok(intent.groups.every(([,category])=>categories.includes(category)));
    const draft=wholesaleEnquiryDraft(new URL(intent.enquiry,'https://www.welmes.business').search,'');
    assert.match(draft,/Destination country/);
    assert.equal(wholesaleEnquiryDraft(new URL(intent.enquiry,'https://www.welmes.business').search,'My unsent buying list'),null);
  }
  assert.equal(wholesaleEnquiryDraft('?wholesale=__proto__',''),null);
  assert.equal(wholesaleEnquiryDraft('?wholesale=https://evil.example',''),null);
  assert.equal(wholesaleEnquiryDraft('?email=secret@example.com',''),null);
  assert.equal(getWholesalePage('/wholesale/skincare','ko').intent,null);
});

test('twenty pilot facts preserve exact identity and fail closed on changed source, status or case quantity',()=>{
  assert.equal(facts.length,20);assert.equal(new Set(facts.map(x=>x.id)).size,20);
  for(const fact of facts){
    const product={id:fact.id,jan:fact.jan,nameEn:fact.nameEn,status:'active',nameEnStatus:'human_approved',description:`ケース入数: ${fact.caseUnits}`};
    assert.equal(matchingBuyerFact(product,facts),fact);
    for(const patch of [{jan:'0000000000000'},{nameEn:'changed'},{status:'inactive'},{nameEnStatus:'pending'},{description:'ケース入数: 99999'}])assert.equal(matchingBuyerFact({...product,...patch},facts),null);
    assert.match(fact.path,new RegExp(`^/products/${fact.id}/`));
    assert.ok(fact.caseUnits>0 && fact.pack && !('price' in fact));
  }
});
