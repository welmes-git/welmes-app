import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';
export const member='11111111-1111-4111-8111-111111111111',admin='22222222-2222-4222-8222-222222222222',otherAdmin='33333333-3333-4333-8333-333333333333';
export const staff={id:admin,admin:true,name:'Admin',email:'admin@example.test',verified:true};
export const buyer={id:member,name:'Buyer',email:'buyer@example.test',verified:true};
export const submission=(key=crypto.randomUUID())=>({action:'send',role:'member',key,email:'buyer@example.test',name:'Buyer',language:'ja',topic:'quote',content:'Synthetic inquiry',context:{},files:[],tokenHash:crypto.randomUUID(),link:'/support#resume=synthetic'});
export async function fixture(){
 let pg;
 if(process.env.SUPPORT_TEST_DATABASE_URL){
  const u=new URL(process.env.SUPPORT_TEST_DATABASE_URL);if(u.hostname!=='127.0.0.1'||!u.pathname.startsWith('/welmes_support_test'))throw Error('Only isolated local test databases are allowed');
  const {default:postgres}=await import(process.env.SUPPORT_POSTGRES_MODULE || 'postgres');
  const sql=postgres(u.href,{max:8,onnotice:()=>{},types:{bigint:{to:20,from:[20],serialize:String,parse:Number}}});
  const exec = async statement => {
    const connection = await sql.reserve();
    try {
      return await connection.unsafe(statement).simple();
    } catch (error) {
      await connection.unsafe('rollback').simple().catch(() => {});
      throw error;
    } finally {
      connection.release();
    }
  };
  pg={connection:sql,exec,query:async(s,args=[])=>({rows:await sql.unsafe(s,args.map((arg,index)=>s.includes('$'+(index+1)+'::jsonb')?sql.json(JSON.parse(arg)):arg))}),close:()=>sql.end()};
  await pg.exec(`drop schema if exists public cascade;drop schema if exists auth cascade;drop schema if exists storage cascade;create schema public;
   do $$begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon;end if;if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated;end if;if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls;end if;end$$;`);
 }else pg=new PGlite();
 await pg.exec(`do $$begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon;end if;if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated;end if;if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls;end if;end$$;create schema auth;create schema storage;
 create table auth.users(id uuid primary key);create table members(id uuid primary key,auth_id uuid,is_admin boolean,company_name text);
 create table support_rooms(id uuid primary key,member_id uuid,member_email text,member_name text,status text,created_at timestamptz,last_message_at timestamptz,last_message text,unread_admin integer);
 create table support_messages(id uuid primary key,room_id uuid,sender_id uuid,sender_name text,role text,content text,created_at timestamptz);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 insert into auth.users values('${member}'),('${admin}'),('${otherAdmin}');
 insert into members values(gen_random_uuid(),'${member}',false,'Buyer'),(gen_random_uuid(),'${admin}',true,'Admin');`);
 for(const f of ['20261003_buyer_support.sql','20261026_buyer_support_dedup.sql','20261121_buyer_support_operations.sql'])await pg.exec(await fs.readFile(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'));
 const rpc=async(actor,guest,body)=>(await pg.query('select public.buyer_support_api($1::jsonb,$2,$3::jsonb) data',[JSON.stringify(actor),guest,JSON.stringify(body)])).rows[0].data;
 const snapshot=(id,view='active')=>rpc(staff,'staff',{action:'snapshot',admin:true,roomId:id,view});
 const change=async(id,action,extra={})=>{const r=(await pg.query('select revision from buyer_support_rooms where id=$1',[id])).rows[0];return rpc(staff,'staff',{action,roomId:id,expectedRevision:r?.revision,requestKey:crypto.randomUUID(),...extra});};
 return {pg,rpc,snapshot,change};
}
