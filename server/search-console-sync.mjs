import {searchAccessToken,querySearchReport,searchWindow,SEARCH_DIMENSIONS,SEARCH_PROPERTY} from './search-console.mjs';
const safeErrors=new Set(['GSC_AUTH_FAILED','GSC_ACCESS_DENIED','GSC_RATE_LIMIT','GSC_UPSTREAM_ERROR','INVALID_SEARCH_RESPONSE','INVALID_GSC_CREDENTIALS']);
export function safeSearchError(error){return safeErrors.has(error?.message)?error.message:'GSC_SYNC_FAILED';}
const validMetric=row=>row && [row.clicks,row.impressions,row.position].every(Number.isFinite) && Number.isInteger(row.clicks) && Number.isInteger(row.impressions) && row.clicks>=0 && row.impressions>=row.clicks && row.position>=0;
export async function querySearchSummary(token,{start,end},fetcher=fetch){
 const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(SEARCH_PROPERTY)+'/searchAnalytics/query';
 const query=async dimensions=>{
  const r=await fetcher(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({startDate:start,endDate:end,type:'web',dataState:'final',...(dimensions?{dimensions}:{}),rowLimit:1000}),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error(r.status===403?'GSC_ACCESS_DENIED':r.status===401?'GSC_AUTH_FAILED':r.status===429?'GSC_RATE_LIMIT':'GSC_UPSTREAM_ERROR');
  const result=await r.json();if(result.rows!==undefined&&!Array.isArray(result.rows))throw Error('INVALID_SEARCH_RESPONSE');
  if(!(result.rows||[]).every(validMetric))throw Error('INVALID_SEARCH_RESPONSE');return result.rows||[];
 };
 const [totals,daily]=await Promise.all([query(null),query(['date'])]);
 if(totals.length>1 || daily.some(r=>!/^\d{4}-\d{2}-\d{2}$/.test(r.keys?.[0])||r.keys[0]<start||r.keys[0]>end))throw Error('INVALID_SEARCH_RESPONSE');
 return {totals:totals[0]?{clicks:totals[0].clicks,impressions:totals[0].impressions,position:totals[0].position}:null,daily:daily.map(r=>({date:r.keys[0],clicks:r.clicks,impressions:r.impressions,position:r.position}))};
}
export async function buildSearchSnapshot(credentials,days,fetcher=fetch,now=new Date()){
 const window=searchWindow(days,now),token=await searchAccessToken(credentials,fetcher);
 const [summary,...reports]=await Promise.all([querySearchSummary(token,window,fetcher),...SEARCH_DIMENSIONS.map(dimension=>querySearchReport(token,{...window,dimension},fetcher))]);
 return {property:SEARCH_PROPERTY,days,...window,source:'api',dataState:'final',...summary,reports:Object.fromEntries(reports.map(r=>[r.dimension,r])),fetchedAt:now.toISOString()};
}
export async function syncSearchConsole(db,credentials,days,fetcher=fetch){
 const lock=await db.rpc('claim_search_console_sync',{p_days:days});
 if(lock.error)throw Error('GSC_STORAGE_FAILED');if(!lock.data)return {skipped:true};
 try{
  const snapshot=await buildSearchSnapshot(credentials,days,fetcher);
  const result=await db.from('search_console_api_reports').upsert({days,snapshot,last_success:snapshot.fetchedAt,last_error:null,locked_until:null});
  if(result.error)throw Error('GSC_STORAGE_FAILED');return {skipped:false,snapshot};
 }catch(error){
  await db.from('search_console_api_reports').update({last_error:safeSearchError(error),locked_until:null}).eq('days',days);
  throw Error(safeSearchError(error));
 }
}
