import fs from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const dir='/Users/kimmingyu/.codex/backups/welmes-release-20261026',schema=JSON.parse(await fs.readFile(dir+'/schema.json')),data=JSON.parse(await fs.readFile(dir+'/affected-data.json'));
const quote=s=>'"'+s.replaceAll('"','""')+'"';const pg=new PGlite({extensions:{pg_trgm,pgcrypto}});const report={scope:'Local reconstruction of actual public columns/constraints/functions/views/triggers and affected data. Supabase platform modeled; existing generated search columns represented as plain columns. No connected writes.',applied:[]};
try{
 await pg.exec(`create role anon;create role authenticated;create role service_role bypassrls;create role supabase_admin;create schema auth;create schema storage;create schema extensions;create extension pgcrypto;create extension pg_trgm;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.role',true)$$;
 create table auth.users(id uuid primary key);create table storage.objects(id uuid primary key,bucket_id text,name text);create table storage.buckets(id text primary key,name text);
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;set check_function_bodies=false;`);
 for(const seq of schema.sequences??[])await pg.exec(`create sequence if not exists public.${quote(seq.sequencename)}`);
 const tables=Object.groupBy(schema.columns,c=>c.table);
 for(const [table,columns]of Object.entries(tables))await pg.exec(`create table public.${quote(table)} (${columns.map(c=>`${quote(c.name)} ${c.type}${c.identity?' generated '+(c.identity==='a'?'always':'by default')+' as identity':c.default&&!c.generated?' default '+c.default:''}${c.notnull?' not null':''}`).join(',')})`);
 let functions=[...schema.functions],views=[...schema.views];
 for(let attempt=0;attempt<8&&(functions.length||views.length);attempt++){const retry=[];for(const f of functions){try{await pg.exec(f.definition);}catch(e){retry.push({...f,error:e.message});}}functions=retry;const retryViews=[];for(const v of views){try{await pg.exec(`create or replace view public.${quote(v.name)} as ${v.definition}`);}catch(e){retryViews.push({...v,error:e.message});}}views=retryViews;}
 if(functions.length||views.length)throw Error('UNRESOLVED_SCHEMA: '+JSON.stringify([...functions,...views].map(x=>({name:x.name,error:x.error}))));
 for(const c of [...schema.constraints].sort((a,b)=>(a.kind==='f')-(b.kind==='f')))await pg.exec(`alter table public.${quote(c.table)} add constraint ${quote(c.name)} ${c.definition}`);
 for(const member of data.members)if(member.auth_id)await pg.query('insert into auth.users values($1) on conflict do nothing',[member.auth_id]);
 for(const table of ['members','orders','order_items']){const columns=Object.keys(data[table][0]??{}).filter(k=>!tables[table].find(c=>c.name===k)?.generated);if(columns.length)await pg.query(`insert into public.${quote(table)} (${columns.map(quote)}) overriding system value select ${columns.map(quote)} from jsonb_populate_recordset(null::public.${quote(table)},$1)`,[JSON.stringify(data[table])]);}
 for(const t of schema.triggers)await pg.exec(t.definition);
 for(const p of schema.policies??[]){const roles=p.roles.map(quote).join(',');await pg.exec(`create policy ${quote(p.policyname)} on public.${quote(p.tablename)} as ${p.permissive} for ${p.cmd} to ${roles}${p.qual?' using('+p.qual+')':''}${p.with_check?' with check('+p.with_check+')':''}`);}
 for(const [table,columns]of Object.entries(tables))if(columns[0].rls)await pg.exec(`alter table public.${quote(table)} enable row level security`);
 const before=(await pg.query('select id,total,status,payment_status from orders order by id')).rows;
 for(const name of (await fs.readdir('supabase/migrations')).filter(n=>/^202611(0[5-9]|1[0-8])_/.test(n)).sort()){try{await pg.exec(await fs.readFile('supabase/migrations/'+name,'utf8'));report.applied.push(name);}catch(e){throw Error(name+': '+e.message+' '+(e.where??''));}}
 const after=(await pg.query('select id,total,status,payment_status from orders order by id')).rows;if(JSON.stringify(before)!==JSON.stringify(after))throw Error('EXISTING_ORDER_CHANGED');
 const dump=await pg.dumpDataDir('gzip');await fs.writeFile(dir+'/rehearsed-local-dump.gz',Buffer.from(await dump.arrayBuffer()),{mode:0o600});report.orderFieldsPreserved=before.length;report.result='PASS';
}catch(e){report.result='FAIL';report.error=e.message;}finally{await pg.close();await fs.writeFile(dir+'/rehearsal-result.json',JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report));}
