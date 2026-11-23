import { createPrivateKey, sign } from 'node:crypto';
export const SEARCH_PROPERTY = 'sc-domain:welmes.business';
export const SEARCH_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
export const SEARCH_DIMENSIONS = ['page', 'query', 'country', 'device'];

// Search Console reporting days use Pacific Time, independently of traffic JST.
export function searchWindow(days = 30, now = new Date()) {
  if (![7, 30, 90].includes(days)) throw Error('INVALID_SEARCH_PERIOD');
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const end = new Date(today+'T00:00:00Z');
  end.setUTCDate(end.getUTCDate()-3);
  const start = new Date(end); start.setUTCDate(start.getUTCDate()-days+1);
  return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10),timeZone:'America/Los_Angeles'};
}
async function requestJson(url, options, fetcher) {
  const response = await fetcher(url, {...options, signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error(response.status===401?'GSC_AUTH_FAILED':response.status===403?'GSC_ACCESS_DENIED':response.status===429?'GSC_RATE_LIMIT':'GSC_UPSTREAM_ERROR');
  return response.json();
}
export async function searchAccessToken(credentials, fetcher = fetch, now = Date.now()) {
  if (credentials?.type !== 'service_account' || credentials.project_id !== 'welmes-search-analytics' || credentials.client_email !== 'welmes-gsc-reader@welmes-search-analytics.iam.gserviceaccount.com') throw Error('INVALID_GSC_CREDENTIALS');
  const issued = Math.floor(now/1000), encode = value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:credentials.client_email,scope:SEARCH_SCOPE,aud:'https://oauth2.googleapis.com/token',iat:issued,exp:issued+3600});
  const signature=sign('RSA-SHA256',Buffer.from(claims),createPrivateKey(credentials.private_key)).toString('base64url');
  const result=await requestJson('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:claims+'.'+signature})},fetcher);
  if(typeof result.access_token!=='string'||!result.access_token)throw Error('GSC_AUTH_FAILED');
  return result.access_token;
}
export async function querySearchReport(token, {start,end,dimension,pageUrls}, fetcher=fetch) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||!SEARCH_DIMENSIONS.includes(dimension))throw Error('INVALID_SEARCH_QUERY');
  let dimensionFilterGroups;
  if (pageUrls !== undefined) {
    if (dimension !== 'page' || !Array.isArray(pageUrls) || pageUrls.length === 0 || pageUrls.some(url => typeof url !== 'string' || !url.startsWith('https://www.welmes.business/'))) {
      throw Error('INVALID_SEARCH_QUERY');
    }
    const expression = '^(' + [...new Set(pageUrls)].map(url => url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$';
    if (expression.length > 4096) throw Error('INVALID_SEARCH_QUERY');
    dimensionFilterGroups = [{groupType:'and',filters:[{dimension:'page',operator:'includingRegex',expression}]}];
  }
  const result=await requestJson('https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(SEARCH_PROPERTY)+'/searchAnalytics/query',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({startDate:start,endDate:end,type:'web',dataState:'final',dimensions:[dimension],rowLimit:1000,startRow:0,...(dimensionFilterGroups ? {dimensionFilterGroups} : {})}),
  },fetcher);
  if(result.rows!==undefined&&!Array.isArray(result.rows))throw Error('INVALID_SEARCH_RESPONSE');
  const rows=(result.rows||[]).map(row=>{
    const label=row.keys?.[0];
    if(typeof label!=='string'||!label||![row.clicks,row.impressions,row.position].every(Number.isFinite)||!Number.isInteger(row.clicks)||!Number.isInteger(row.impressions)||row.clicks<0||row.impressions<row.clicks||row.position<0)throw Error('INVALID_SEARCH_RESPONSE');
    return {label,clicks:row.clicks,impressions:row.impressions,position:row.position};
  });
  return {rows,dimension,start,end,source:'api',timeZone:'America/Los_Angeles',limited:rows.length>=1000,coverage:pageUrls ? 'selected_page_rows' : 'top_rows'};
}
