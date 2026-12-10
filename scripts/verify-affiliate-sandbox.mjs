// Driving real Sandbox checkout is a browser step. This runner pins the target
// and verifies saved database/provider references; it never fabricates payment.
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const ref='zkzxrpfmoskwhitkaudu';
const stage='https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app';
const providerOnly=process.argv.includes('--provider-only');
const orders=process.argv.slice(2).filter(arg=>arg!=='--provider-only');
if(orders.length!==2||orders.some(id=>!/^ORD-[A-Za-z0-9-]+$/.test(id))||orders[0]===orders[1])throw Error('TWO_NEW_SANDBOX_ORDER_IDS_REQUIRED');
const query=`select jsonb_agg(jsonb_build_object('order_id',o.id,'created_at',o.created_at,'provider',o.payment_provider,
 'payment_status',o.payment_status,'paid',o.paid_amount,'currency',o.paid_currency,'refunded',o.refunded_amount,
 'review',o.payment_review_required,'provider_order',o.paypal_order_id,'capture',o.payment_reference,
 'attributed',exists(select 1 from affiliate_order_attributions a where a.order_id=o.id),
 'events',(select jsonb_agg(jsonb_build_object('id',w.event_id,'type',w.event_type,'outcome',w.outcome)) from paypal_webhook_events w where w.order_id=o.id),
 'closure',(select jsonb_agg(jsonb_build_object('id',l.id,'actor',l.actor_id,'evidence',l.new_value)) from affiliate_audit_log l where l.entity_id=o.id and l.action='fulfilment_review_closed'),
 'refunds',(select jsonb_agg(jsonb_build_object('id',r.refund_id,'amount',r.amount,'currency',r.currency,'status',r.status,'event',r.event_id)) from paypal_refunds r where r.order_id=o.id),
 'allocations',(select jsonb_agg(jsonb_build_object('id',r.id,'principal',r.refunded_product_minor,'status',r.status,'maker',r.submitted_by,'checker',r.reviewed_by)) from affiliate_refund_reviews r where r.order_id=o.id),
 'ledger',(select jsonb_agg(jsonb_build_object('type',l.transaction_type,'amount',l.amount_minor,'key',l.idempotency_key)) from affiliate_commission_ledger l join affiliate_order_lines ol on ol.id=l.order_line_id join affiliate_order_attributions a on a.id=ol.attribution_id where a.order_id=o.id)
 )) evidence from orders o where o.id in (${orders.map(id=>"'"+id+"'").join(',')});`;
const result=JSON.parse(execFileSync('supabase',['db','query','--linked','--project-ref',ref,query],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const data=result.rows?.[0]?.evidence;
if(!Array.isArray(data)||data.length!==2)throw Error('SANDBOX_ORDERS_NOT_FOUND');
const failures=[],affiliateFailures=[];
for(const row of data){
 if(row.provider!=='paypal'||row.currency!=='JPY'||Number(row.paid)!==10000||Number(row.refunded)!==10000||!row.provider_order||!row.capture)failures.push(row.order_id+':PAYMENT_REFUND_MISMATCH');
 if(row.review||!row.closure?.length)failures.push(row.order_id+':FULFILMENT_REVIEW_NOT_CLOSED');
 if(!row.events?.some(e=>e.type==='PAYMENT.CAPTURE.COMPLETED'&&e.outcome==='paid'))failures.push(row.order_id+':SIGNED_CAPTURE_EVIDENCE_MISSING');
 if(!row.refunds?.length||!row.refunds.every(r=>r.status==='COMPLETED'&&r.currency==='JPY'&&r.event&&row.events?.some(e=>e.id===r.event&&e.type==='PAYMENT.CAPTURE.REFUNDED')))failures.push(row.order_id+':SIGNED_PROVIDER_REFUND_EVIDENCE_MISSING');
 if(!row.attributed)affiliateFailures.push(row.order_id+':NO_AFFILIATE_ATTRIBUTION');
 if(!row.allocations?.length||!row.allocations.every(a=>a.status==='approved'&&a.checker&&a.checker!==a.maker))affiliateFailures.push(row.order_id+':INDEPENDENT_ALLOCATION_MISSING');
 if(!row.ledger?.length||row.ledger.filter(l=>['accrual','adjustment','reversal'].includes(l.type)).reduce((a,l)=>a+Number(l.amount),0)!==0)affiliateFailures.push(row.order_id+':LEDGER_NOT_ZERO');
}
if(!data.some(row=>row.refunds?.length===2&&row.refunds.some(r=>Number(r.amount)===3000)&&row.refunds.some(r=>Number(r.amount)===7000)))failures.push('PARTIAL_AND_REMAINING_REFUND_EVIDENCE_MISSING');
if(!providerOnly)failures.push(...affiliateFailures);
const directory=new URL('../output/affiliate-release/',import.meta.url);await fs.mkdir(directory,{recursive:true});
await fs.writeFile(new URL('sandbox-orders.json',directory),JSON.stringify({staging:stage,project:ref,verified_at:new Date().toISOString(),scope:providerOnly?'checkout_and_signed_provider_refunds':'attributed_affiliate_refunds',passed:failures.length===0,failures,affiliate_verified:affiliateFailures.length===0,affiliate_failures:affiliateFailures,orders:data,limitations:['Browser Sandbox approval and staging runtime identity were checked separately.','Unapproved country policies remain blocked; provider-only verification does not establish an attributed commission or payout path.']},null,2));
console.log(JSON.stringify({passed:failures.length===0,failures}));if(failures.length)process.exitCode=1;
