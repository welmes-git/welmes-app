const normalize=value=>String(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function querySignals(query, brands=[]) {
  const value=normalize(query);
  const company=['welmes','velmes','웰메스'].some(name=>value.includes(normalize(name)));
  const brand=!company && brands.some(name=>normalize(name).length>=3 && value.includes(normalize(name)));
  const words=String(query).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const b2b=/卸|도매|批發|批发|опт|ขายส่ง/i.test(query)||/wholesale|wholesaler|supplier|distributor|bulk|b2b|großhandel|grosshandel|\bgros\b|mayorista|al por mayor|ban si|grosir|pakyawan/i.test(words);
  return {company,brand,b2b,classification:company?'company':brand?'supplier_brand':b2b?'nonbrand_b2b':'unclassified'};
}
export function summarizeSearch(snapshot, brands) {
  const rows=snapshot.reports.query.rows.map(row=>({...row,...querySignals(row.label,brands)}));
  const visibleClicks=rows.reduce((sum,row)=>sum+row.clicks,0);
  return {start:snapshot.start,end:snapshot.end,propertyTotals:snapshot.totals,visibleQueryClicks:visibleClicks,
    clicksNotAttributedToVisibleQueries:snapshot.totals?Math.max(0,snapshot.totals.clicks-visibleClicks):null,
    visibleB2BQueries:rows.filter(row=>row.b2b),queryRows:rows,
    note:'Query rows cover disclosed top queries only. Hidden queries are not assigned to branded or nonbranded traffic. Page totals are not property totals.'};
}
export function growthDecision({publishedDate,cutoff,indexed=0,inspected=0,cohortClicks=0,inquirySessions=0,applicationSessions=0}) {
  const fullDays=Math.max(0,Math.floor((Date.parse(cutoff)-Date.parse(publishedDate))/86400000));
  if(!inspected)return {stage:'check_indexing',fullDays,expand:false};
  if(indexed/inspected<0.8)return {stage:'improve_discovery',fullDays,expand:false};
  if(fullDays<28)return {stage:'collect_post_change_data',fullDays,expand:false};
  if(cohortClicks<10)return {stage:'improve_search_reach',fullDays,expand:false};
  if(inquirySessions+applicationSessions<2)return {stage:'review_buyer_conversion',fullDays,expand:false};
  return {stage:'review_expansion_candidates',fullDays,expand:false,
    note:'Operational screening thresholds are not statistical proof. Review enquiry quality, supply evidence and comparable periods before publishing another batch.'};
}
