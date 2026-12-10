import test from 'node:test';
import assert from 'node:assert/strict';
import { createAffiliateSignupHandler } from '../server/affiliate-signup.mjs';
import { signAffiliateToken } from '../server/affiliate-cookie.mjs';

test('signup boundary verifies origin and signed HttpOnly token; completion uses verified auth identity',async()=>{
 const calls=[];const secret='Synthetic-unsigned-values-are-not-trusted';
 const handler=createAffiliateSignupHandler({env:{AFFILIATE_COOKIE_SECRET:secret},client:{rpc:async(name,args)=>{calls.push({name,args});return {data:name==='prepare_affiliate_signup'?'a'.repeat(64):null,error:null};},auth:{getUser:async token=>({data:{user:token==='test-bearer'?{id:'verified-id'}:null},error:null})}}});
 const request=(body,headers={})=>new Request('https://welmes.test/api/affiliate-signup',{method:'POST',headers:{origin:'https://welmes.test','content-type':'application/json',...headers},body:JSON.stringify(body)});
 assert.equal((await handler(request({action:'prepare'},{origin:'https://evil.test'}))).status,403);
 assert.deepEqual(await (await handler(request({action:'prepare',partner:'forged'}))).json(),{receipt:null});assert.equal(calls.length,0);
 const cookie=`welmes-affiliate=${signAffiliateToken('A'.repeat(43),secret)}`;
 assert.match((await (await handler(request({action:'prepare'},{cookie}))).json()).receipt,/^[a-f0-9]{64}$/);
 assert.equal((await handler(request({action:'complete'},{cookie}))).status,401);
 assert.equal((await handler(request({action:'complete',user:'forged'},{cookie,authorization:'Bearer test-bearer'}))).status,200);
 assert.equal(calls.at(-1).args.p_user,'verified-id');
 assert.equal((await handler(request({action:'prepare'},{cookie:cookie+'x'}))).status,200);
});
