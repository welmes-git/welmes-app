import fs from 'node:fs/promises';
import postgres from 'postgres';

export async function openLoadDatabase(raw) {
 const u=new URL(raw||'http://invalid');
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.hostname!=='127.0.0.1'||u.port!=='55437'||!['/welmes_affiliate_load','/welmes_affiliate_load_growth'].includes(u.pathname)||u.username!=='postgres'||u.password||u.search||u.hash)throw Error('UNSAFE_LOAD_DATABASE_TARGET');
 return postgres(raw,{max:30,onnotice:()=>{}});
}
export async function seedLoadDatabase(sql,scale=1) {
 if(![1,3].includes(scale))throw Error('UNSUPPORTED_LOAD_SCALE');
 const exec=async text=>sql.unsafe(text).simple();
 const read=async path=>fs.readFile(new URL('../../'+path,import.meta.url),'utf8');
 if((await sql`select to_regclass('public.affiliate_accounts') relation`)[0].relation)throw Error('LOAD_DATABASE_MUST_BE_EMPTY');
 await exec(await read('tests/helpers/supabase-local-platform.sql'));
 await exec(await read('supabase_schema.sql'));
 await exec(await read('supabase/bootstrap/commerce-relations.sql'));
 await exec("insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values('00000000-0000-0000-0000-000000000001','install-admin@example.test','{}',now()); update members set is_admin=true,status='approved' where auth_id='00000000-0000-0000-0000-000000000001'");
 const files=(await fs.readdir(new URL('../../supabase/migrations',import.meta.url))).filter(n=>n.endsWith('.sql')).sort();
 for(const file of files)await exec(await read('supabase/migrations/'+file));
 const partners=100*scale,orders=10000*scale,clicks=900000*scale;
 await exec(`
 update affiliate_program_settings set policy_version='load-test-only',program_public=true,applications_open=true,link_creation_enabled=true,attribution_enabled=true,direct_commission_enabled=true,payout_requests_enabled=true;
 insert into affiliate_release_policies(kind,country_code,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 values('country','JP','load-test-only','approved',now()-interval '1 day','SYNTHETIC LOAD TEST ONLY','{"partner_types":["creator"],"payout_currency":"JPY"}','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
 insert into affiliate_release_policies(kind,version,status,effective_at,evidence_reference,decision,submitted_by,reviewed_by)
 select k,'load-test-only','approved',now()-interval '1 day','SYNTHETIC LOAD TEST ONLY','{}','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002' from unnest(array['privacy','disclosure','tax','settlement','return_hold']) k;
 insert into products(id,name,name_en,name_en_status,brand,wholesale_price,stock,status,set_options)
 values(900001,'Load fixture','Load fixture','human_approved','Synthetic',10000,1000000,'active','[{"id":"S","unitsPerSet":1,"wholesalePrice":10000}]');
 insert into affiliate_product_rules(product_id,eligible,direct_rate_bps,policy_version,reason,actor_id)
 values(900001,true,200,'load-test-only','SYNTHETIC LOAD TEST ONLY','00000000-0000-0000-0000-000000000001');
 create temporary table load_partners as select g,md5('load-user-'||g)::uuid uid,md5('load-partner-'||g)::uuid pid,md5('load-app-'||g)::uuid aid from generate_series(1,${partners}) g;
 insert into auth.users(id,email,email_confirmed_at) select uid,'load-'||g||'@example.test',now() from load_partners;
 insert into affiliate_applications(id,auth_user_id,partner_type,country_code,preferred_language,contact_name,contact_email,channels,status,terms_version)
 select aid,uid,'creator','JP','en','Load fixture','load-'||g||'@example.test','[{"type":"website","url":"https://example.test"}]','approved','load-test-only' from load_partners;
 insert into affiliate_accounts(id,auth_user_id,application_id,partner_type,approved_by)
 select pid,uid,aid,'creator','00000000-0000-0000-0000-000000000001' from load_partners;
 insert into affiliate_terms_acceptances(auth_user_id,terms_version,source) select uid,'load-test-only','application' from load_partners;
 insert into affiliate_partner_clearances(partner_id,country_policy_id,tax_reference,payout_profile_reference,status,submitted_by,reviewed_by)
 select pid,(select id from affiliate_release_policies where kind='country'),'SYNTHETIC TAX','SYNTHETIC PAYOUT','approved','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002' from load_partners;
 insert into affiliate_links(id,partner_id,code,product_id,idempotency_key)
 select md5('load-link-'||g)::uuid,pid,'LOADLINK'||lpad(g::text,12,'0'),900001,'synthetic-load-link-'||g from load_partners;
 insert into affiliate_click_events(link_id,session_token_hash,event_kind,consent_state,occurred_at,expires_at)
 select md5('load-link-'||(1+(g%${partners})))::uuid,decode(md5('click-a-'||g)||md5('click-b-'||g),'hex'),'qualified','granted',now()-make_interval(days=>(g%90)::int),now()+interval '1 day' from generate_series(1,${clicks}) g;
 insert into orders(id,member_id,member_name,total,subtotal,status,payment_status,payment_method,payment_provider,paid_amount,paid_currency,created_at)
 select 'LOAD-'||g,(select id from members where auth_id='00000000-0000-0000-0000-000000000001'),'Synthetic load buyer',10000,10000,'completed','paid','bank_transfer','bank',10000,'JPY',now()-interval '40 days' from generate_series(1,${orders}) g;
 insert into order_items(order_id,quantity,product_snapshot,set_option)
 select 'LOAD-'||g,1,'{"id":900001,"name":"Load fixture","wholesalePrice":10000}','{"id":"S","unitsPerSet":1,"wholesalePrice":10000}' from generate_series(1,${orders}) g;
 insert into affiliate_order_attributions(order_id,partner_id,link_id,policy_version,attribution_window_hours,currency,reason)
 select 'LOAD-'||g,md5('load-partner-'||(1+(g%${partners})))::uuid,md5('load-link-'||(1+(g%${partners})))::uuid,'load-test-only',24,'JPY','SYNTHETIC LOAD TEST' from generate_series(1,${orders}) g;
 insert into affiliate_order_lines(attribution_id,order_item_id,product_id,eligible_net_minor,direct_rate_bps,policy_version,currency)
 select a.id,i.id,900001,10000,200,'load-test-only','JPY' from affiliate_order_attributions a join order_items i on i.order_id=a.order_id;
 insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at)
 select a.partner_id,l.id,'accrual','pending',200,'JPY','load-accrual-'||l.id,'load','Synthetic load only',now()-interval '40 days' from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id;
 insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at)
 select a.partner_id,l.id,'confirmation','confirmed',200,'JPY','load-confirmation-'||l.id,'load','Synthetic load only',now()-interval '35 days' from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id;
 -- Positive/negative adjustments exercise the same rows as realistic corrections.
 insert into affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,created_at)
 select a.partner_id,l.id,'adjustment','confirmed',case when k%2=0 then 1 else -1 end,'JPY','load-adjust-'||l.id||'-'||k,'load','Synthetic paired load correction',now()-interval '34 days' from affiliate_order_lines l join affiliate_order_attributions a on a.id=l.attribution_id cross join generate_series(1,8) k;
 analyze;`);
 const manifest={partners,orders,clicks,ledger_rows:orders*10,migrations:files.length,last_migration:files.at(-1),seeded_at:new Date().toISOString()};
 await sql`create table public.affiliate_load_manifest (manifest jsonb not null)`;
 await sql`insert into public.affiliate_load_manifest values (${sql.json(manifest)})`;
 return manifest;
}
