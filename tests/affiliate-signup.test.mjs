import test from 'node:test';
import assert from 'node:assert/strict';
import { createAffiliateSignupHandler } from '../server/affiliate-signup.mjs';
import { signAffiliateToken, affiliateCookieToken } from '../server/affiliate-cookie.mjs';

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

test('Google OAuth referral cookie is server-signed, verified against Auth and cleared after one completion',async()=>{
 const calls=[];const secret='Synthetic-google-oauth-signing-secret-0123456789';
 const handler=createAffiliateSignupHandler({env:{AFFILIATE_COOKIE_SECRET:secret,VITE_GOOGLE_AUTH_ENABLED:'true'},client:{
  rpc:async(name,args)=>{calls.push({name,args});return {data:name==='prepare_affiliate_signup'?'b'.repeat(64):null,error:null};},
  auth:{getUser:async token=>({data:{user:token==='google-bearer'?{id:'verified-google-id'}:null},error:null})},
 }});
 const request=(body,headers={})=>new Request('https://welmes.test/api/affiliate-signup',{method:'POST',headers:{origin:'https://welmes.test','content-type':'application/json',...headers},body:JSON.stringify(body)});
 const affiliateCookie=`welmes-affiliate=${signAffiliateToken('B'.repeat(43),secret)}`;
 const expectedHash=affiliateCookieToken(new Headers({cookie:affiliateCookie}),secret);
 const prepared=await handler(request({action:'prepare_google'},{cookie:affiliateCookie}));
 assert.equal(prepared.status,200);assert.equal(calls[0].name,'prepare_affiliate_signup');assert.deepEqual(calls[0].args,{p_session_token_hash:expectedHash});
 const value=prepared.headers.get('set-cookie');assert.match(value,/HttpOnly/);assert.match(value,/SameSite=Lax/);assert.match(value,/Secure/);
 const signedReferral=value.match(/welmes-google-referral=([^;]+)/)[1];
 assert.equal((await handler(request({action:'complete_google'},{cookie:`welmes-google-referral=${signedReferral}`}))).status,401);
 const completed=await handler(request({action:'complete_google'},{cookie:`welmes-google-referral=${signedReferral}`,authorization:'Bearer google-bearer'}));
 assert.equal(completed.status,200);assert.equal(calls.at(-1).args.p_user,'verified-google-id');
 assert.match(completed.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await handler(request({action:'complete_google'},{cookie:`welmes-google-referral=${signedReferral}`,authorization:'Bearer google-bearer'}))).status,200);
 const disabled=createAffiliateSignupHandler({env:{},client:{}});
 assert.equal((await disabled(request({action:'prepare_google'})).then(r=>r.status)),503);
 assert.equal((await handler(request({action:'prepare_google'},{origin:'https://attacker.test',cookie:affiliateCookie}))).status,403);
});
