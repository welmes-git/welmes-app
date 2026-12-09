-- Expose only the administrative dispatch decision, without releasing the
-- financial hold. Older snapshots remain readable by the updated client.
begin;
do $$
declare source text; marker text;
begin
  source:=pg_get_functiondef('public.order_fulfilment_api(jsonb)'::regprocedure);
  marker:='''review_required'',coalesce(o.payment_review_required,false),';
  if position(marker in source)=0 then raise exception 'FULFILMENT_SNAPSHOT_DRIFT'; end if;
  execute replace(source,marker,marker||
    '''partial_refund_dispatch_allowed'',case when admin then public.partial_refund_fulfilment_ready(o.id) else false end,');
end $$;
commit;
