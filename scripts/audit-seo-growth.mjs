import fs from 'node:fs/promises';
import path from 'node:path';
import { buildSearchSnapshot } from '../server/search-console-sync.mjs';
import { searchAccessToken, querySearchReport, SEARCH_PROPERTY } from '../server/search-console.mjs';
import { queryDatabase } from './lib/supabase-management.mjs';
import { brandNames } from '../src/config/brandNames.ts';
import { summarizeSearch, growthDecision } from './lib/seo-growth-measurement.mjs';
import {cohortVisits,conversionAfterVisit} from './lib/seo-traffic-measurement.mjs';

const directory='output/seo-growth-2026-10-18';
const cohort=JSON.parse(await fs.readFile(`${directory}/cohort.json`,'utf8'));
const credentials=JSON.parse(await fs.readFile('/Users/kimmingyu/.config/welmes/gsc/credentials.json','utf8'));
const date=new Date().toISOString();
let periods;
if(process.argv.includes('--reuse-baseline'))({periods}=JSON.parse(await fs.readFile(`${directory}/search-baseline.json`,'utf8')));
else {periods=[];for(const days of [7,30])periods.push(await buildSearchSnapshot(credentials,days));}
let inspections=JSON.parse(await fs.readFile(`${directory}/index-baseline.json`,'utf8'));
if(process.argv.includes('--inspect')) {
  const token=await searchAccessToken(credentials);
  const results=[];
  // Fixed representative sample, never all products or all language variants.
  for(const item of inspections.results) {
    const response=await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({inspectionUrl:item.url,siteUrl:SEARCH_PROPERTY,languageCode:'en-US'}),signal:AbortSignal.timeout(20000)});
    const data=await response.json(),status=data.inspectionResult?.indexStatusResult;
    if(!response.ok)throw Error(`Google inspection HTTP ${response.status}`);
    results.push({url:item.url,httpStatus:response.status,verdict:status?.verdict,coverageState:status?.coverageState,lastCrawlTime:status?.lastCrawlTime,googleCanonical:status?.googleCanonical});
  }
  inspections={checkedAt:date,results};
}
const safePaths=cohort.urls.map(url=>url.replace(/^(\/products\/\d+)\/.*$/,'$1'));
if(safePaths.some(p=>!/^\/[a-zA-Z0-9/_-]*$/.test(p)))throw Error('Unsafe measurement path');
const traffic=await queryDatabase(`begin read only; set local statement_timeout='2s'; with ${cohortVisits({paths:safePaths})}
 select (select count(*)::int from public.traffic_sessions where started_at>=now()-interval '30 days') as consented_sessions,
 (select count(*)::int from cohort_sessions) as cohort_sessions,
 (select count(*)::int from cohort_sessions where channel='organic_search') as cohort_organic_sessions,
 (select count(*)::int from cohort_sessions c where ${conversionAfterVisit('inquiry_submitted')}) as inquiry_sessions,
 (select count(*)::int from cohort_sessions c where ${conversionAfterVisit('application_submitted')}) as application_sessions,
 (select count(*)::int from public.traffic_sessions where started_at>=now()-interval '30 days' and channel='ai_referral') as confirmed_ai_referral_sessions,
 coalesce((select jsonb_agg(m) from (
   select c.country,c.language,count(*)::int as sessions,
    count(*) filter(where c.channel='organic_search')::int as organic_sessions,
    count(*) filter(where ${conversionAfterVisit('inquiry_submitted')})::int as inquiry_sessions,
    count(*) filter(where ${conversionAfterVisit('application_submitted')})::int as application_sessions
   from cohort_sessions c group by c.country,c.language order by count(*) desc,c.country,c.language
 ) m),'[]'::jsonb) as cohort_markets,
 (select max(last_seen) from public.traffic_metadata) as latest_collection; commit;`);
const report30=periods.find(p=>p.days===30);
let cohortPageSource = report30.reports.page;
if (cohortPageSource.limited) {
  const token = await searchAccessToken(credentials);
  cohortPageSource = await querySearchReport(token, {
    start:report30.start,
    end:report30.end,
    dimension:'page',
    pageUrls:cohort.urls.map(url => `https://www.welmes.business${url}`),
  });
}
const cohortPages=cohort.urls.map(p=>{const url=`https://www.welmes.business${p}`;return cohortPageSource.rows.find(row=>row.label===url)||{label:url,clicks:0,impressions:0,position:null,observed:false};});
const report={checkedAt:date,trafficMeasurementVersion:2,cohortSearchMeasurementVersion:2,cohortPageSource,publishedDate:cohort.startedAt,search:periods.map(p=>summarizeSearch(p,[...Object.keys(brandNames),...Object.values(brandNames),'SMILY METHOD','Daiichi Sekken','Kokuryudo','Taiyo Brush','Hakugen','Life Range'])),
  searchReports:periods.map(({days,start,end,reports})=>({days,start,end,reports})),
  cohortPages,inspections,traffic:traffic[0],measurementLimits:['Google uses Pacific dates and final data with a delay; site sessions use the last 30 actual days.','Google country, query and page reports are separate aggregates; do not join their rows to invent country-query attribution. URL language is content language, not visitor nationality.','Consented sessions are not all people. Enquiry instrumentation was repaired on 2026-10-18; earlier zeros cannot prove no enquiries occurred.','AI referrals require a transmitted referrer. This does not measure all AI citations or answer impressions.','Orders and revenue are not attributed to visitor sessions; do not calculate SEO revenue ROI.']};
report.measurementLimits.push('Traffic measurement v2 requires a conversion after the first cohort page view. Earlier reports counted same-session co-occurrence; do not treat differences as business performance changes.');
report.measurementLimits.push('Cohort search measurement v2 uses a selected-page query when the general 30-day page report reaches its row limit. Missing rows remain unobserved. Compare earlier cohort impression totals with this measurement change in mind.');
report.decision=growthDecision({publishedDate:cohort.startedAt,cutoff:report30.end,indexed:inspections.results.filter(r=>r.verdict==='PASS').length,inspected:inspections.results.length,cohortClicks:cohortPages.reduce((sum,p)=>sum+p.clicks,0),inquirySessions:traffic[0].inquiry_sessions,applicationSessions:traffic[0].application_sessions});
const destination=path.join(directory,`review-${date.replace(/[:.]/g,'-')}.json`);
await fs.writeFile(destination,JSON.stringify(report,null,2));
console.log(JSON.stringify({file:destination,search:report.search.map(p=>({start:p.start,end:p.end,totals:p.propertyTotals,visibleB2BQueries:p.visibleB2BQueries.length})),traffic:report.traffic,decision:report.decision}));
