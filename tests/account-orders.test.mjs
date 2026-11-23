import test from 'node:test';import assert from 'node:assert/strict';
import {filterAccountOrders,formatRecordedAmount} from '../src/lib/accountOrders.ts';
const orders=[{id:'older',memberId:'me',date:'2026-09-01',status:'shipped',paymentStatus:'unpaid',items:[{product:{name:'Japanese Mask',nameI18n:{ko:'일본 마스크'}}}],poNumber:'PO-001'},{id:'newer',memberId:'me',date:'2026-10-01',status:'completed',paymentStatus:'paid',items:[]},{id:'private',memberId:'other',date:'2026-10-02',status:'pending',items:[]}];
test('account search and summary filters never expose another member’s orders',()=>{
 assert.deepEqual(filterAccountOrders(orders,'me').map(o=>o.id),['newer','older']);
 assert.equal(filterAccountOrders(orders,'me','마스크')[0].id,'older');
 assert.equal(filterAccountOrders(orders,'me','PO-001')[0].id,'older');
 assert.equal(filterAccountOrders(orders,'me','','active')[0].id,'older');
 assert.equal(filterAccountOrders(orders,'me','','unpaid')[0].id,'older');
 assert.equal(filterAccountOrders(orders,'me','private').length,0);
});
test('recorded amounts use order currency independently of display exchange rates',()=>{
 assert.match(formatRecordedAmount(1000,'en','JPY'),/1,000/);
 assert.equal(formatRecordedAmount(25,'en','USD'),'$25.00');
});
