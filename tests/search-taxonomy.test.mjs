import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesSearch} from '../src/lib/productSearch.ts';
import entries from '../src/config/searchTaxonomy.json' with {type:'json'};
test('every registered taxonomy category supports all configured native labels',()=>{
 for(const entry of entries.filter(r=>r.category)){
  const product={name:'Generic item',brand:'Test',category:entry.category};
  for(const alias of entry.aliases)assert.ok(matchesSearch(product,alias),`${entry.category}: ${alias}`);
 }
});
test('subtypes use name evidence and preserve AND matching with brand, JAN and quantities',()=>{
 const brush={id:1,name:'ライオン 歯ブラシ 2本',brand:'ライオン',category:'Oral Care',jan:'4900000000001'};
 assert.ok(matchesSearch(brush,'칫솔'));assert.ok(matchesSearch(brush,'LION 칫솔'));assert.ok(matchesSearch(brush,'toothbrush'));
 assert.equal(matchesSearch(brush,'치약'),false);
 assert.equal(matchesSearch({...brush,name:'Generic item',description:'Compare with toothpaste'},'치약'),false);
 const shampoo={id:2,name:'シャンプー 500ml',brand:'Test',category:'Hair Care'};
 assert.ok(matchesSearch(shampoo,'샴푸 500 ml'));assert.ok(matchesSearch(shampoo,'ヘアケア'));
 assert.equal(matchesSearch(shampoo,'샴푸 400ml'),false);
});
