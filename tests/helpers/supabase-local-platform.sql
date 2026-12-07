do $$begin create role anon;exception when duplicate_object then null;end$$;
do $$begin create role authenticated;exception when duplicate_object then null;end$$;
do $$begin create role service_role bypassrls;exception when duplicate_object then null;end$$;
   create schema auth;create schema storage;create schema extensions;
   create extension pgcrypto;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
   create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.role',true),'')$$;
   create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,banned_until timestamptz);
   create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
   create publication supabase_realtime;
   grant usage on schema public,auth,storage to anon,authenticated,service_role;
   -- Explicit local platform grant fixture. Production grants are not inferred.
   alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
   alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;
