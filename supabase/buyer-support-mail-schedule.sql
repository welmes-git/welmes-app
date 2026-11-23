do $$ begin
 if not exists(select 1 from vault.secrets where name='member_mail_worker_url') or not exists(select 1 from vault.secrets where name='member_mail_worker_token') then raise exception 'Existing protected mail worker secrets required'; end if;
 if exists(select 1 from cron.job where jobname='welmes-buyer-support-mail') then perform cron.unschedule('welmes-buyer-support-mail'); end if;
end $$;
select cron.schedule('welmes-buyer-support-mail','* * * * *', $$
 select net.http_post(
  url := regexp_replace((select decrypted_secret from vault.decrypted_secrets where name='member_mail_worker_url'),'/member-mail-worker$','/buyer-support-mail'),
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='member_mail_worker_token')),
  body := '{}'::jsonb
 );
$$);
