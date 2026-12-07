import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareReorder, mergeReorderCart } from '../src/lib/reorder.ts';
const product = {id:1,name:'Current product',status:'active',stock:100,wholesalePrice:1200,setOptions:[{id:'S1',unitsPerSet:5,wholesalePrice:5000,description:'5 pieces'}]};
const old = {...product,wholesalePrice:700,setOptions:[{...product.setOptions[0],wholesalePrice:3000}]};
const line = {product:old,quantity:2,setOption:old.setOptions[0]};
test('reorder uses current product and exact current option with no historical prices',()=>{
 const result=prepareReorder([line],[product]);assert.deepEqual(result.issues,[]);assert.equal(result.items[0].product,product);assert.equal(result.items[0].setOption,product.setOptions[0]);assert.equal(result.items[0].setOption.wholesalePrice,5000);
});
test('deleted, inactive, public snapshot, changed or removed packs reject the whole reorder',()=>{
 for (const products of [[],[{...product,status:'inactive'}],[{...product,publicOnly:true}],[{...product,snapshotGeneratedAt:'2026-10-01'}],[{...product,setOptions:[]}],[{...product,setOptions:[{...product.setOptions[0],unitsPerSet:6}]}]]) {
  const result=prepareReorder([line],products);assert.equal(result.items.length,0);assert.equal(result.issues.length,1);
 }
 const second={...product,id:2};const result=prepareReorder([line,{product:second,quantity:1,setOption:second.setOptions[0]}],[product]);assert.equal(result.items.length,0,'no partial reorder');
});
test('aggregated packs and existing cart consume the same stock pool',()=>{
 const second={...product.setOptions[0],id:'S2',unitsPerSet:10};const current={...product,stock:29,setOptions:[product.setOptions[0],second]};
 const result=prepareReorder([line],[current],[{product:current,quantity:2,setOption:second}]);assert.equal(result.items.length,0);assert.equal(result.issues[0].reason,'stock');
 assert.equal(prepareReorder([line],[{...current,stock:30}],[{product:current,quantity:2,setOption:second}]).items.length,1);
});
test('invalid quantities, unknown pricing and altered existing packs require review',()=>{
 for(const quantity of [0,-1,1.5,NaN,Number.MAX_SAFE_INTEGER+1])assert.equal(prepareReorder([{...line,quantity}],[product]).items.length,0);
 assert.equal(prepareReorder([line],[{...product,setOptions:[{...product.setOptions[0],wholesalePrice:0}]}]).items.length,0);
 assert.equal(prepareReorder([line],[product],[{...line,setOption:{...line.setOption,unitsPerSet:10}}]).items.length,0);
});
test('duplicate historical rows merge before a server quote, preserving current snapshots',()=>{
 const result=prepareReorder([line,line],[product]);assert.equal(result.items[0].quantity,4);
 const cart=mergeReorderCart([line],result.items);assert.equal(cart[0].quantity,6);assert.equal(cart[0].product,product);assert.equal(cart[0].setOption,product.setOptions[0]);assert.equal(line.quantity,2);
});

test('each SKU consumes only its own pieces across the order and existing cart', () => {
  const caseProduct = { ...product, stock: 15 };
  const loose = { ...product, id: 2, stock: 2, setOptions: [] };
  const prior = [line, { product: loose, quantity: 2 }];
  const existing = [{ ...line, quantity: 1 }];
  const exact = prepareReorder(prior, [caseProduct, loose], existing);
  assert.deepEqual(exact.issues, []);
  assert.deepEqual(exact.items.map(item => item.quantity), [2, 2]);

  const short = prepareReorder(prior, [caseProduct, { ...loose, stock: 1 }], existing);
  assert.deepEqual(short.issues, [{ productId: loose.id, reason: 'stock' }]);
  assert.deepEqual(short.items, []);
});
