import fs from 'node:fs/promises';
import {queryDatabase} from './lib/supabase-management.mjs';
import {searchAccessToken,SEARCH_PROPERTY} from '../server/search-console.mjs';
import {cohortVisits,conversionAfterVisit} from './lib/seo-traffic-measurement.mjs';
const root='output/seo-global-2026-10-19';
const cohort=JSON.parse(await fs.readFile(root+'/cohort.json'));
const at=new Date().toISOString();
async function readQuery(sql){for(let attempt=0;;attempt++){try{return await queryDatabase(sql);}catch(error){if(attempt>=2||!/HTTP (400|429|5\d\d)/.test(error.message))throw error;await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}}}
const coverage=await readQuery("begin read only;set local statement_timeout='8s';with locales as(select unnest(seo_languages) as language from catalog_seo_public where status='active'),counts as(select language,count(*)::int as products from locales group by language) select (select count(*)::int from products where status='active') as active,(select count(*)::int from products where status='active' and nullif(trim(description),'') is null) as missing_source,(select jsonb_object_agg(language,products) from counts) as published;commit;");
const traffic=await readQuery(`begin read only;set local statement_timeout='3s';with ${cohortVisits({allBuyerPages:true})}
 select v.country,v.language,count(*)::int as consented_sessions,count(*) filter(where v.channel='organic_search')::int as organic_sessions,count(*) filter(where v.channel='ai_referral')::int as confirmed_ai_referral_sessions,
 count(*) filter(where ${conversionAfterVisit('inquiry_submitted','v')})::int as inquiry_sessions,
 count(*) filter(where ${conversionAfterVisit('application_submitted','v')})::int as application_sessions from cohort_sessions v group by v.country,v.language order by count(*) desc,v.country,v.language;commit;`);
let inspections=[];
if(process.argv.includes('--inspect')){
 const credentials=JSON.parse(await fs.readFile('/Users/kimmingyu/.config/welmes/gsc/credentials.json'));const token=await searchAccessToken(credentials);
 for(const url of cohort.additionalInspectionUrls){const response=await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({inspectionUrl:url,siteUrl:SEARCH_PROPERTY,languageCode:'en-US'}),signal:AbortSignal.timeout(20_000)});const data=await response.json();if(!response.ok)throw Error(`Google inspection HTTP ${response.status}`);const s=data.inspectionResult?.indexStatusResult;inspections.push({url,verdict:s?.verdict,coverageState:s?.coverageState,lastCrawlTime:s?.lastCrawlTime,googleCanonical:s?.googleCanonical});}
}
const reviews=(await fs.readdir('output/seo-growth-2026-10-18')).filter(f=>/^review-.*\.json$/.test(f)).sort();
const search=reviews.length?JSON.parse(await fs.readFile('output/seo-growth-2026-10-18/'+reviews.at(-1))):null;
const searchByContentLanguage={};for(const row of search?.searchReports.find(p=>p.days===30)?.reports.page.rows||[]){let url;try{url=new URL(row.label);}catch{continue;}const language=url.pathname.match(/^\/(ja|zh-TW|zh|ko|es|fr|de|vi|th|id|fil|ru)(?:\/|$)/)?.[1]||'en';const item=searchByContentLanguage[language]??={observedPages:0,clicks:0,impressions:0};item.observedPages++;item.clicks+=row.clicks;item.impressions+=row.impressions;}
const report={checkedAt:at,publicationDate:cohort.publishedAt,googlePublicationDate:cohort.googlePacificDate,coverage:coverage[0],traffic,inspections,searchSource:reviews.at(-1)||null,searchByContentLanguage,limits:['Read the companion growth review for Google final dates. Top page rows do not equal all property traffic; an absent row is not proof of zero.','URL language identifies content, not visitor nationality. Country and query reports cannot be joined to invent country-keyword attribution.','Site metrics include consenting sessions only; no personal identifiers or inquiry text are exported.','AI referrers are observed visits, not all AI mentions or citations. Orders and revenue are not attributed.']};
report.trafficMeasurementVersion=2;report.limits.push('Conversions require a page view first. Earlier same-session co-occurrence reports are not directly comparable.');
const filename=`${root}/monitor-${at.replace(/[:.]/g,'-')}.json`;await fs.writeFile(filename,JSON.stringify(report,null,2));console.log(JSON.stringify({file:filename,coverage:report.coverage,inspected:inspections.length,indexed:inspections.filter(i=>i.verdict==='PASS').length,consentedCohortSessions:traffic.reduce((n,m)=>n+m.consented_sessions,0)}));
