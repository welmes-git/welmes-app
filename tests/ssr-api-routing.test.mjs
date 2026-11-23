import test from 'node:test';
import assert from 'node:assert/strict';
import ssrHandler, {resolvePath} from '../api/ssr.ts';
import {serveCrawl} from '../api/crawl.ts';

test('Vercel rewrites preserve route queries and accept absolute original URLs',()=>{
  assert.equal(resolvePath('/api/ssr?path=/ko/brands/Biore&page=2&sort=recent',null),'/ko/brands/Biore?page=2&sort=recent');
  assert.equal(resolvePath('/api/ssr?path=/wrong&page=2','https://www.welmes.business/zh-TW/wholesale/skincare?ref=campaign'),'/zh-TW/wholesale/skincare?ref=campaign&page=2');
  assert.equal(resolvePath('/api/ssr?path=/brands/Biore&page=3','/brands/Biore?page=2'),'/brands/Biore?page=2');
  assert.equal(resolvePath('/api/ssr?path=/buying-guide%23section',null),'/buying-guide');
});

test('crawl rewrite supports GET and HEAD with the configured canonical host',async()=>{
  const env={PUBLIC_SITE_URL:'https://www.welmes.business'};
  const url='https://deployment.invalid/api/crawl?path=/llms.txt';
  const head=serveCrawl(new Request(url,{method:'HEAD'}),env);
  assert.equal(head.status,200);assert.match(head.headers.get('content-type'),/^text\/plain/);assert.equal(await head.text(),'');
  const get=serveCrawl(new Request(url),env);assert.match(await get.text(),/https:\/\/www.welmes.business\/wholesale/);
  assert.equal(serveCrawl(new Request(url,{method:'POST'}),env).status,405);
  assert.equal(serveCrawl(new Request('https://deployment.invalid/api/crawl?path=/missing'),env).status,404);
});

test('SSR failures keep internal diagnostics out of both public response adapters',async()=>{
  const originalError=console.error, logs=[];
  console.error=(...args)=>logs.push(args);
  try {
    const request=new Request('https://example.test/api/ssr',{headers:{'x-vercel-original-url':'http://['}});
    const response=await ssrHandler(request);
    assert.equal(response.status,500);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(await response.text(),'Service temporarily unavailable. Please try again.');
    const nodeResponse={statusCode:0,headers:{},setHeader(key,value){this.headers[key]=value;},end(body){this.body=body;}};
    await ssrHandler({url:'/api/ssr',method:'GET',headers:{'x-vercel-original-url':'http://['}},nodeResponse);
    assert.equal(nodeResponse.statusCode,500);
    assert.equal(nodeResponse.body,'Service temporarily unavailable. Please try again.');
    assert.equal(logs.length,2);
  } finally { console.error=originalError; }
});
