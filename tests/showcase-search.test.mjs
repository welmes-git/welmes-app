import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {matchesSearch} from '../src/lib/productSearch.ts';
const products=JSON.parse(fs.readFileSync('src/data/smily-method/search.json'));
const drafts=JSON.parse(fs.readFileSync('src/data/smily-method/drafts.json'));
test('SMILY METHOD showcase search includes all existing variants and native translated names',()=>{
 assert.equal(products.length,drafts.length);
 for(const draft of drafts){const product=products.find(p=>p.jan===draft.jan);assert.ok(product);assert.equal(product.name,draft.name);assert.deepEqual(product.nameI18n,{...draft.names,ja:draft.name});assert.equal(product.path,`/brands/smily-method/products/${draft.jan}`);for(const name of Object.values(product.nameI18n))assert.ok(matchesSearch(product,name));}
 for(const query of ['smily method','SmilyMethod','ＳＭＩＬＹ ＭＥＴＨＯＤ','スマイリーメソッド','스마일리 메소드'])assert.equal(products.filter(p=>matchesSearch(p,query)).length,22);
 assert.equal(products.filter(p=>matchesSearch(p,products[0].jan)).length,1);
 assert.equal(products.filter(p=>matchesSearch(p,'4580554980000')).length,0);
});
