import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const [origin, output] = process.argv.slice(2);
if (!origin || !output || !/^https:\/\/(?:www\.welmes\.business|welmes-[a-z0-9-]+\.vercel\.app)$/.test(origin)) throw new Error('Provide a WELMES deployment and report path');
const facts = JSON.parse(await fs.readFile(new URL('../src/data/buyerProductPilot.json', import.meta.url)));
const pages = ['/wholesale', '/wholesale/skincare', '/wholesale/haircare', '/wholesale/makeup', '/wholesale/bodycare', '/wholesale/fragrance', '/wholesale/beauty-tools', '/buying-guide', '/brands/smily-method', ...facts.map(f => f.path), '/ko/wholesale/skincare', '/ja/wholesale/skincare', '/zh-TW/wholesale/skincare', '/sitemaps/en.xml', '/sitemaps/ja.xml'];
const run = promisify(execFile), production = origin === 'https://www.welmes.business';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'welmes-growth-'));
const results = []; let cursor = 0;
try {
  await Promise.all(Array.from({length:2}, async () => {
    while (cursor < pages.length) {
      const i = cursor++, resource = pages[i];
      try {
        let status, body;
        if (production) { const response=await fetch(origin+resource,{signal:AbortSignal.timeout(30_000)}); status=response.status;body=await response.text(); }
        else {
          const file=path.join(temp,String(i));
          const {stdout}=await run('npx',['--yes','vercel@64.5.0','curl',resource,'--deployment',origin,'--','--silent','--show-error','--max-time','30','--output',file,'--write-out','%{http_code}'],{timeout:60_000,maxBuffer:200_000});
          status=Number(stdout.trim().match(/(\d{3})$/)?.[1]); body=await fs.readFile(file,'utf8');
        }
        const checks={status:status===200};
        if(resource.startsWith('/sitemaps')) {checks.xml=body.startsWith('<?xml');checks.pilotPresent=facts.every(f=>body.includes(resource.includes('/ja.')?'/ja'+f.path:f.path));}
        else {
          checks.canonical=body.includes(`rel="canonical" href="https://www.welmes.business${resource}"`);
          checks.indexable=!/<meta[^>]+(?:name="robots"[^>]+content="[^"]*noindex|content="[^"]*noindex[^>]+name="robots")/i.test(body);
          checks.ssr=/<h1[\s>]/.test(body);checks.structuredData=body.includes('application/ld+json');
          const fact=facts.find(f=>f.path===resource);
          if(fact){checks.productReference=body.includes('Wholesale product reference')&&body.includes(fact.jan)&&body.includes('Listed source case pack');checks.enquiry=body.includes(`/support?product=${fact.id}`);}
          else if(resource.startsWith('/wholesale')) {checks.buyerAnswers=body.includes('Can I ask about products before registering?'); checks.directEnquiry=body.includes('/support?wholesale=');if(resource==='/wholesale/skincare')checks.packComparison=body.includes('Compare exact skincare product packs')&&body.includes(facts.find(f=>f.id===5984).jan);}
          else if(resource==='/buying-guide'||resource==='/brands/smily-method')checks.discoveryLinks=body.includes('/wholesale/skincare');
          else checks.localePreserved=!body.includes('Compare exact skincare product packs');
        }
        results[i]={path:resource,status,checks,pass:Object.values(checks).every(Boolean),...(resource.startsWith('/sitemaps')?{urls:(body.match(/<loc>/g)||[]).length}:{})};
      } catch(error) {results[i]={path:resource,pass:false,error:error.message.split('\n')[0]};}
    }
  }));
  const report={checkedAt:new Date().toISOString(),origin,pass:results.every(r=>r.pass),results};
  await fs.writeFile(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({pass:report.pass,checked:results.length,failures:results.filter(r=>!r.pass)},null,2));
  if(!report.pass)process.exitCode=1;
} finally {await fs.rm(temp,{recursive:true,force:true});}
