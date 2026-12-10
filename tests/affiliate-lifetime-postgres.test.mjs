import test from 'node:test';
import assert from 'node:assert/strict';
import postgres from 'postgres';
import { lifetimeDatabase, lifetimeIds as ids, shipping } from './helpers/lifetime-affiliate-database.mjs';

// Dedicated EMPTY loopback database only. Existing affiliate load/test databases
// and every remote or production URL are rejected before any SQL is sent.
const enabled=process.env.WELMES_LIFETIME_POSTGRES_TEST==='1';
test('PostgreSQL independent sessions: first touch, signup receipt replay, order retry and worker claims', {skip:!enabled},async()=>{
 const raw=process.env.WELMES_LIFETIME_DATABASE_URL;
 const u=new URL(raw||'http://invalid');
 const allowedTargets=[['55437','/welmes_lifetime_test_20261210'],['55438','/welmes_lifetime_release_20261210']];
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.hostname!=='127.0.0.1'||!allowedTargets.some(([port,pathname])=>u.port===port&&u.pathname===pathname)||u.username!=='postgres'||u.password||u.search||u.hash)throw Error('UNSAFE_LIFETIME_DATABASE_TARGET');
 const sql=postgres(raw,{max:8,onnotice:()=>{}});const seed=await sql.reserve();let f;
 const jsonArgs=args=>args.map(v=>{if(typeof v==='string'&&/^[\[{]/.test(v)){try{return sql.json(JSON.parse(v));}catch{/* Plain text. */}}return v;});
 const query=async(text,args=[])=>{const result=await seed.unsafe(text,jsonArgs(args));const big=new Set((result.columns||[]).filter(c=>c.type===20).map(c=>c.name));return {rows:Array.from(result,r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,big.has(k)?Number(v):v])))};};
 const db={exec:text=>seed.unsafe(text).simple(),query,close:async()=>{}};
 try{
  if((await sql`select to_regclass('public.members') relation`)[0].relation)throw Error('LIFETIME_DATABASE_MUST_BE_EMPTY');
  f=await lifetimeDatabase({database:db});await db.exec('reset role');
  const uid='20000000-0000-0000-0000-000000000001';const hash='b'.repeat(64);
  await f.click(f.links[0].product.code,hash);await f.click(f.links[1].product.code,hash);const receipt=await f.prepare(hash);
  await f.signup(uid,null);await f.approveBuyer(uid);await db.exec('reset role');
  const asSession=(uid,role,work)=>sql.begin(async tx=>{
   await tx`select set_config('request.jwt.sub',${uid||''},true),set_config('request.jwt.role',${role},true)`;
   await tx.unsafe('set local role '+role);return work(tx);
  });
  await Promise.all(Array.from({length:4},()=>asSession(null,'service_role',tx=>tx`select complete_affiliate_signup(${uid},${receipt})`)));
  assert.equal(Number((await sql`select count(*) n from affiliate_member_referrals`)[0].n),1);
  assert.equal((await sql`select partner_id from affiliate_member_referrals`)[0].partner_id,f.partners[0]);
  const args=[JSON.stringify([{product_id:900002,set_option_id:'S',quantity:1},{product_id:900003,set_option_id:'S',quantity:1}]),JSON.stringify(shipping),'bank_transfer',null,null,'JPY',null,'lifetime-concurrent-order-key',hash];
  const orders=await Promise.all(Array.from({length:4},()=>asSession(uid,'authenticated',tx=>tx.unsafe('select place_order_with_affiliate($1,$2,$3,$4,$5,$6,$7,$8,$9) result',jsonArgs(args)))));
  const order=orders[0][0].result.order_id;
  assert.equal(new Set(orders.map(r=>r[0].result.order_id)).size,1);
  assert.equal(Number((await sql`select count(*) n from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=${order}`)[0].n),2);
  await asSession(ids.admin,'authenticated',tx=>tx`select record_wire_payment(${order},'SYNTHETIC-CONCURRENT-WIRE',30000,'JPY',now(),0,0)`);
  const claims=await Promise.all(Array.from({length:3},()=>asSession(null,'service_role',tx=>tx`select * from claim_affiliate_outbox(100)`)));
  const all=claims.flat();assert.equal(new Set(all.map(e=>String(e.id))).size,all.length);
  await Promise.all(all.map(e=>asSession(null,'service_role',tx=>tx`select finish_affiliate_outbox(${e.id})`)));
  const accruals=await sql`select order_line_id,count(*) n,sum(amount_minor) amount from affiliate_commission_ledger where transaction_type='accrual' group by order_line_id`;
  assert.equal(accruals.length,2);assert.ok(accruals.every(r=>Number(r.n)===1));assert.equal(accruals.reduce((n,r)=>n+Number(r.amount),0),300);
  const ledger=await sql`select count(*) n from affiliate_commission_ledger`;
  console.log(JSON.stringify({scope:'dedicated loopback PostgreSQL; independent sessions; no external funds',signup_relations:1,retried_orders:1,line_snapshots:2,accrual_rows:2,accrual_minor:300,ledger_rows:Number(ledger[0].n)}));
 }finally{seed.release();await sql.end();}
});
