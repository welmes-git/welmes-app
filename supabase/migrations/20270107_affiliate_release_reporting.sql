begin;
do $$declare s text;marker text;begin
 s:=pg_get_functiondef('public.affiliate_partner_report(integer)'::regprocedure);
 marker:=$s$'balance',public.affiliate_partner_balance(partner),$s$;
 if position(marker in s)=0 then raise exception 'AFFILIATE_REPORT_DRIFT';end if;
 execute replace(s,marker,marker||$s$
 'settlement',public.affiliate_settlement_balance(partner,(date_trunc('month',now() at time zone 'Asia/Tokyo')-interval '1 month')::date),$s$);
end $$;
-- The configured duration alone does not authorize confirmation after expiry
-- or suspension of the approved return policy.
do $$declare s text;marker text;begin
 s:=pg_get_functiondef('public.affiliate_enqueue_due_confirmations()'::regprocedure);
 marker:='if hold_days is null then return 0; end if;';
 if position(marker in s)=0 then raise exception 'AFFILIATE_CONFIRMATION_DRIFT';end if;
 execute replace(s,marker,$s$if hold_days is null or not exists(select 1 from public.affiliate_release_policies p
  where p.kind='return_hold' and p.country_code='' and p.status='approved' and p.effective_at<=now()
   and (p.expires_at is null or p.expires_at>now())) then return 0; end if;$s$);
end $$;
commit;
