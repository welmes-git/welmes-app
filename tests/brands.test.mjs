import {test} from 'node:test';
import assert from 'node:assert/strict';
import {brandEntries,brandInitial,brandMatches} from '../src/lib/brands.ts';
test('Japanese canonical slugs match encoded HTTP paths and aliases', async () => {
 const {brandPath,brandForPath}=await import('../src/lib/brands.ts');
 const entries=brandEntries([['ビオレ',2],['ビオレ(Biore)',3],['エビス',1]]);
 assert.equal(brandPath('ビオレ'),'/brands/'+encodeURIComponent('ビオレ'));
 assert.equal(brandForPath(entries,new URL('https://www.welmes.business'+brandPath('ビオレ')).pathname).count,5);
 assert.equal(brandPath('EBISU（エビス）'),'/brands/'+encodeURIComponent('エビス'));
});
test('brand aliases keep raw product lookup names while normalizing display variants',()=>{
 const brands=brandEntries([['Acme',2],[' ACME ',3],['Ａｃｍｅ',1],['Different',4],[' ',10]]);
 const acme=brands.find(b=>b.key==='acme');assert.equal(acme.count,6);assert.deepEqual(acme.aliases,['Acme',' ACME ','Ａｃｍｅ']);assert.equal(brands.filter(b=>b.count>0).length,2);
 assert.equal(brandMatches(acme,'acme'),true);
});
test('Korean initials and alphabet filters match real brand names',()=>{
 assert.equal(brandInitial('가나다'),'ㄱ');assert.equal(brandInitial('Acme'),'A');assert.equal(brandInitial('ビオレ'),'は');assert.equal(brandInitial('あお'),'あ');
 assert.equal(brandMatches(brandEntries([['가나다',2]]).find(b=>b.name==='가나다'),'ㄱㄴ'),true);
});

test('international labels support both scripts without changing product lookup or existing URLs', async()=>{
 const {brandPath}=await import('../src/lib/brands.ts');
 for(const locale of ['en','ko','zh','vi','th','id','es','fr','de','ru']){
  const kao=brandEntries([['花王',25]],locale).find(b=>b.count===25);
  assert.equal(kao.displayName,'Kao');assert.equal(kao.name,'花王');assert.deepEqual(kao.aliases,['花王']);
  assert.equal(brandMatches(kao,'kao'),true);assert.equal(brandMatches(kao,'花王'),true);
  assert.equal(brandInitial(kao.displayName),'K');assert.equal(brandPath(kao.name),'/brands/%E8%8A%B1%E7%8E%8B');
 }
 assert.equal(brandEntries([['花王',25]],'ja-JP').find(b=>b.count===25).displayName,'花王');
 assert.equal(brandEntries([['未登録ブランド',1]],'en').find(b=>b.count===1).displayName,'未登録ブランド');
});
