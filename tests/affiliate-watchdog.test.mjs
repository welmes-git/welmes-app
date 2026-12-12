import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkAffiliateWatchdog, nextWatchdogState, checkAffiliateSurfaces, deliverWatchdogNotification} from '../scripts/lib/affiliate-watchdog.mjs';

const target = 'https://zkzxrpfmoskwhitkaudu.supabase.co/functions/v1/affiliate-worker';
const env = {
  WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT: 'staging',
  WELMES_AFFILIATE_WORKER_URL: target,
  WELMES_AFFILIATE_WORKER_SECRET: 'test-worker-secret',
  WELMES_STAGING_ANON_KEY: 'test-anon-key',
};
const healthyBody = {
  healthy: true,
  observed_at: '2026-12-09T06:00:00.000Z',
  last_success_at: '2026-12-09T05:59:00.000Z',
};
const response = (body, status = 200) => ({ok: status >= 200 && status < 300, status, json: async () => body});

test('watchdog accepts the staging health response schema and sends health credentials', async () => {
  const result = await checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async (url, init) => {
    assert.equal(url, target);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.deepEqual(JSON.parse(init.body), {mode: 'health'});
    assert.equal(init.headers.authorization, 'Bearer test-anon-key');
    assert.equal(init.headers['x-worker-secret'], 'test-worker-secret');
    return response(healthyBody);
  }});
  assert.deepEqual(result, healthyBody);
});

for (const status of [401, 403]) {
  test(`watchdog reports a redacted HTTP ${status} error`, async () => {
    await assert.rejects(checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => response({}, status)}),
      error => error.code === `WATCHDOG_HTTP_${status}` && error.message === `WATCHDOG_HTTP_${status}`);
  });
}

test('watchdog maps a timed out request to a redacted timeout code', async () => {
  const timeout = new DOMException('private endpoint details', 'TimeoutError');
  await assert.rejects(checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => { throw timeout; }}),
    error => error.code === 'WATCHDOG_TIMEOUT' && error.message === 'WATCHDOG_TIMEOUT');
});

test('watchdog rejects an unhealthy worker response', async () => {
  await assert.rejects(checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => response({...healthyBody, healthy: false})}),
    error => error.code === 'WATCHDOG_UNHEALTHY');
});

test('watchdog rejects invalid target URLs before making a request', async () => {
  let requested = false;
  await assert.rejects(checkAffiliateWatchdog({env: {...env, WELMES_AFFILIATE_WORKER_URL: 'https://example.test/worker'},
    now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => { requested = true; }}), error => error.code === 'WATCHDOG_TARGET_REJECTED');
  assert.equal(requested, false);
});

test('watchdog requires both staging credentials before making a request', async () => {
  let requested = false;
  await assert.rejects(checkAffiliateWatchdog({env: {...env, WELMES_STAGING_ANON_KEY: ''},
    now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => { requested = true; }}), error => error.code === 'WATCHDOG_CONFIGURATION_REQUIRED');
  assert.equal(requested, false);
});

test('watchdog rejects missing or malformed health timestamps', async () => {
  for (const body of [
    {healthy: true, observed_at: healthyBody.observed_at},
    {...healthyBody, last_success_at: 'yesterday'},
    {...healthyBody, last_success_at: '2026-12-09'},
    {...healthyBody, healthy: 'true'},
  ]) {
    await assert.rejects(checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => response(body)}),
      error => error.code === 'WATCHDOG_RESPONSE_INVALID');
  }
});

test('watchdog hides transport error details', async () => {
  await assert.rejects(checkAffiliateWatchdog({env, now: () => Date.parse('2026-12-09T06:00:00Z'), fetchImpl: async () => { throw new Error('private token or URL'); }}),
    error => error.code === 'WATCHDOG_REQUEST_FAILED' && !error.message.includes('private'));
});

test('watchdog CLI exits non-zero and prints only a redacted error code', () => {
  const script = fileURLToPath(new URL('../scripts/affiliate-watchdog.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script], {encoding: 'utf8', env: {
    ...process.env,
    WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT: 'staging',
  WELMES_AFFILIATE_WORKER_URL: target,
    WELMES_AFFILIATE_WORKER_SECRET: '',
    WELMES_STAGING_ANON_KEY: '',
  }});
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stderr), {healthy: false, error_code: 'WATCHDOG_CONFIGURATION_REQUIRED'});
  assert.equal(result.stdout.includes('test-worker-secret'), false);
  assert.equal(result.stderr.includes('test-anon-key'), false);
});

test('watchdog independently rejects stale, replayed and future healthy heartbeats', async () => {
  const now = () => Date.parse('2026-12-09T06:00:00Z');
  for (const body of [
    {...healthyBody, observed_at:'2026-12-09T05:57:00Z'},
    {...healthyBody, last_success_at:'2026-12-09T05:44:00Z'},
    {...healthyBody, observed_at:'2026-12-09T06:02:00Z'},
    {...healthyBody, last_success_at:'2026-12-09T06:02:00Z'},
  ]) await assert.rejects(checkAffiliateWatchdog({env, now, fetchImpl:async()=>response(body)}), error=>error.code==='WATCHDOG_HEARTBEAT_STALE');
});

test('independent watchdog opens once, suppresses repeats, retries mail and resolves after two healthy observations', async () => {
  const good=['worker_and_financial_integrity','website','auth_configuration'].map(name=>({name,healthy:true}));
  const bad=good.map(c=>c.name==='website'?{name:c.name,healthy:false,error_code:'WATCHDOG_WEBSITE_UNAVAILABLE'}:c);
  const opts={now:()=>Date.parse('2026-12-09T06:00:00Z'),incidentId:()=> 'synthetic-incident'};
  let run=nextWatchdogState(null,bad,opts);assert.equal(run.notification,null);
  run=nextWatchdogState(run.state,bad,opts);assert.equal(run.notification.kind,'opened');
  const repeated=nextWatchdogState(run.state,bad,opts);assert.equal(repeated.notification.incident_id,run.notification.incident_id);
  let deliveries=0;
  await deliverWatchdogNotification(run.notification,bad,{env:{WELMES_WATCHDOG_RESEND_API_KEY:'fixture'},fetchImpl:async(url,init)=>{
    deliveries++;assert.equal(url,'https://api.resend.com/emails');assert.equal(init.headers['idempotency-key'],'welmes-watchdog-synthetic-incident-opened');
    const body=JSON.parse(init.body);assert.deepEqual(body.to,['welmes0001@gmail.com']);assert.doesNotMatch(body.text,/fixture|test-worker-secret|test-anon-key/);return response({id:'local-receipt'});
  }});
  assert.equal(deliveries,1);run.state.incident.opened_sent=true;
  run=nextWatchdogState(run.state,bad,opts);assert.equal(run.notification,null);
  run=nextWatchdogState(run.state,good,opts);assert.equal(run.notification,null);
  run=nextWatchdogState(run.state,good,opts);assert.equal(run.notification.kind,'resolved');
  run.state.incident.resolved_sent=true;
  const relapsed=nextWatchdogState(run.state,bad,{...opts,incidentId:()=> 'synthetic-relapse'});
  assert.equal(relapsed.state.incident,null);
  assert.equal(nextWatchdogState(relapsed.state,bad,{...opts,incidentId:()=> 'synthetic-relapse'}).notification.incident_id,'synthetic-relapse');
  run=nextWatchdogState(run.state,good,opts);assert.equal(run.state.incident,null);
  assert.throws(()=>nextWatchdogState({version:1,failures:'x',successes:0,incident:null},good,opts),/WATCHDOG_STATE_INVALID/);
});

test('website or Auth failure is detected even when the worker is healthy, with no account writes', async () => {
  const options={env:{...env,WELMES_AFFILIATE_SITE_URL:'https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app'},
    now:()=>Date.parse('2026-12-09T06:00:00Z'), fetchImpl:async(url,init)=>{
      if(url===target)return response(healthyBody);
      assert.notEqual(init.method,'POST');
      if(url.includes('/auth/v1/settings'))return response({},503);
      return {ok:false,text:async()=>'',status:503};
    }};
  const results=await checkAffiliateSurfaces(options);
  assert.equal(results[0].healthy,true);assert.equal(results[1].healthy,false);assert.equal(results[2].healthy,false);
  await assert.rejects(checkAffiliateSurfaces({...options,env:{...options.env,WELMES_AFFILIATE_SITE_URL:'https://www.welmes.business'}}),/WATCHDOG_SITE_TARGET_REJECTED/);
});


test('watchdog production configuration is explicitly target-bound to Production APIs', async () => {
  const prodWorker='https://thookpcnwjbtjoiyzesh.supabase.co/functions/v1/affiliate-worker';let calls=[];
  const prodEnv={WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT:'production',WELMES_AFFILIATE_WORKER_URL:prodWorker,WELMES_AFFILIATE_WORKER_SECRET:'prod-worker-secret',WELMES_PRODUCTION_ANON_KEY:'prod-anon-key',WELMES_AFFILIATE_SITE_URL:'https://www.welmes.business'};
  const body={healthy:true,observed_at:'2026-12-09T06:00:00.000Z',last_success_at:'2026-12-09T05:59:00.000Z'};
  const result=await checkAffiliateSurfaces({env:prodEnv,now:()=>Date.parse('2026-12-09T06:00:00Z'),fetchImpl:async(url,init)=>{calls.push({url,init});if(url===prodWorker)return response(body);if(url.endsWith('/auth/v1/settings'))return response({disable_signup:false});return {ok:true,status:200,text:async()=>'<h1>Refer Once. Earn for a Lifetime.</h1>'}}});
  assert.equal(result.every(x=>x.healthy),true);assert.ok(calls.some(x=>x.url==='https://thookpcnwjbtjoiyzesh.supabase.co/auth/v1/settings'&&x.init.headers.apikey==='prod-anon-key'));assert.ok(calls.some(x=>x.url==='https://www.welmes.business/partners'));
  await assert.rejects(checkAffiliateWatchdog({env:{...prodEnv,WELMES_AFFILIATE_WORKER_URL:target},fetchImpl:async()=>{throw Error('must not request')}}),e=>e.code==='WATCHDOG_TARGET_REJECTED');
  await assert.rejects(checkAffiliateSurfaces({env:{...prodEnv,WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT:'staging'},fetchImpl:async()=>{throw Error('must not request')}}),e=>e.code==='WATCHDOG_SITE_TARGET_REJECTED');
});

test('watchdog recognizes the intake page marker and still rejects a generic success page',async()=>{
 const prodEnv={WELMES_AFFILIATE_WATCHDOG_ENVIRONMENT:'production',WELMES_AFFILIATE_WORKER_URL:'https://thookpcnwjbtjoiyzesh.supabase.co/functions/v1/affiliate-worker',WELMES_AFFILIATE_WORKER_SECRET:'fixture-secret',WELMES_PRODUCTION_ANON_KEY:'fixture-anon',WELMES_AFFILIATE_SITE_URL:'https://www.welmes.business'};
 for(const [html,expected]of [['<div data-welmes-partners="true"><h1>Applications and information</h1></div>',true],['<h1>Generic fallback</h1>',false]]){
  const results=await checkAffiliateSurfaces({env:prodEnv,now:()=>Date.parse('2026-12-09T06:00:00Z'),fetchImpl:async url=>url===prodEnv.WELMES_AFFILIATE_WORKER_URL?response(healthyBody):url.endsWith('/auth/v1/settings')?response({disable_signup:false}):{ok:true,status:200,text:async()=>html}});
  assert.equal(results.find(x=>x.name==='website').healthy,expected);
 }
});
