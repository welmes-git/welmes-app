-- Run after deploying member-mail-worker and creating Vault secrets through the dashboard:
-- member_mail_worker_url = https://<project-ref>.supabase.co/functions/v1/member-mail-worker
-- member_mail_worker_token = the value configured as MEMBER_MAIL_WORKER_SECRET
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='member_mail_worker_url') or not exists(select 1 from vault.decrypted_secrets where name='member_mail_worker_token') then
  raise exception 'Configure member mail worker URL and token in Supabase Vault first';
 end if;
 if exists(select 1 from cron.job where jobname='welmes-member-mail') then perform cron.unschedule('welmes-member-mail'); end if;
end $$;
select cron.schedule('welmes-member-mail','* * * * *', $$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='member_mail_worker_url'),
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='member_mail_worker_token')),
  body := '{}'::jsonb
 );
$$);
