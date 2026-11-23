// Reports only: no event ingestion, customer data or business state is changed.
export function cohortVisits({paths,allBuyerPages=false}={}) {
 let predicate;
 if(allBuyerPages)predicate="(e.page ~ '^(/(en|ja|zh|zh-TW|ko|es|fr|de|vi|th|id|fil|ru))?/products/[0-9]+$' or e.page ~ '^(/(en|ja|zh|zh-TW|ko|es|fr|de|vi|th|id|fil|ru))?/wholesale(/|$)')";
 else {
  if(!Array.isArray(paths)||!paths.length||paths.some(p=>typeof p!=='string'||!/^\/[a-zA-Z0-9/_-]*$/.test(p)))throw Error('Unsafe measurement paths');
  predicate=`e.page in(${[...new Set(paths)].map(p=>`'${p}'`).join(',')})`;
 }
 return `cohort_sessions as (
  select s.id,s.channel,s.country,s.language,min(e.occurred_at) as first_view
  from public.traffic_sessions s join public.traffic_events e on e.session_id=s.id
  where s.started_at>=now()-interval '30 days' and e.occurred_at>=now()-interval '30 days'
   and e.event='page_view' and ${predicate}
  group by s.id,s.channel,s.country,s.language
 )`;
}
export function conversionAfterVisit(event,alias='c') {
 if(!['inquiry_submitted','application_submitted'].includes(event)||!/^[a-z][a-z0-9_]*$/.test(alias))throw Error('Unsafe conversion predicate');
 return `exists(select 1 from public.traffic_events conversion where conversion.session_id=${alias}.id and conversion.event='${event}' and conversion.occurred_at>=${alias}.first_view)`;
}
