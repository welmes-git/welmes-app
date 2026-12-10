-- ISOLATED STAGING zkzxrpfmoskwhitkaudu ONLY. Synthetic physical evidence;
-- uses existing Sandbox refund records and never calls a payment/carrier API.
begin;
select set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
select set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
do $$
declare o public.orders%rowtype; item public.order_items%rowtype;
  availability jsonb; dispatch jsonb; result jsonb; previous jsonb;
begin
  if not exists(select 1 from public.members where auth_id=auth.uid()
    and email='welmes-test-admin-a@example.test' and is_admin) then raise exception 'WRONG_STAGING_IDENTITY'; end if;
  for o in select * from public.orders where id in ('ORD-20261207-8BFFD','ORD-20261207-E8FCC') order by id for update loop
    if not o.payment_review_required then continue; end if;
    if not public.partial_refund_fulfilment_ready(o.id) then raise exception 'REFUND_NOT_APPROVED:%',o.id; end if;
    if o.paid_amount<>10000 or o.refunded_amount<>3000 or o.fulfilment_revision<>0
      or not exists(select 1 from public.affiliate_order_attributions a where a.order_id=o.id and a.partner_id='ca8cc32f-ea79-40a6-8f80-41a691465b2c') then
      raise exception 'WRONG_REFUND_FIXTURE';
    end if;
    select * into strict item from public.order_items i where i.order_id=o.id;
    if item.product_snapshot->>'id'<>'900001' or item.quantity<>1 then raise exception 'WRONG_REFUND_ITEM'; end if;
    availability:=public.supply_evidence_api(jsonb_build_object('action','save_availability','key',gen_random_uuid(),
      'product_id',900001,'set_option_id','S','source_key','qa-refund-'||o.id,'expected_revision',0,
      'status','confirmed','checked_at',now(),'valid_until',now()+interval '1 day',
      'evidence_reference','STAGING SIMULATION ONLY: two pieces; no physical-stock claim',
      'data',jsonb_build_object('basis','physical','available_quantity',2,'observed_quantity',2,
        'public_note','Isolated QA simulation only; not actual inventory.')));
    dispatch:=public.order_fulfilment_api(jsonb_build_object('order_id',o.id,'action','ship','request_key',gen_random_uuid(),
      'expected_revision',0,'carrier','STAGING-SIMULATED-CARRIER','tracking_number','QA-RECOVERY-'||o.id,
      'transport_mode','air','shipped_at',now(),'checks',jsonb_build_object(
        'allocation',jsonb_build_object('confirmed',true,'reference','STAGING QA allocation simulation'),
        'export_review',jsonb_build_object('confirmed',true,'reference','STAGING QA export simulation'),
        'packing',jsonb_build_object('confirmed',true,'reference','STAGING QA packing simulation')),
      'lines',jsonb_build_array(jsonb_build_object('order_item_id',item.id,'quantity',item.quantity,
        'supply_evidence_id',availability->>'record_id','allocation_reference','QA remaining-goods simulation; no physical shipment'))));
    if not (select payment_review_required from public.orders where id=o.id) then raise exception 'HOLD_CLEARED_DURING_DISPATCH'; end if;
    perform public.order_fulfilment_api(jsonb_build_object('order_id',o.id,'action','delivery','request_key',gen_random_uuid(),
      'expected_revision',1,'shipment_id',dispatch->>'shipment_id','status','delivered','event_at',now(),
      'evidence_reference','STAGING SIMULATION ONLY: remaining goods delivered; no physical delivery'));
    result:=public.admin_close_fulfilment_review(o.id,'partial_refund_verified',
      'Isolated QA simulation: existing completed Sandbox JPY 3000 refund, independent product allocation, net JPY 140 commission; synthetic remaining-goods delivery verified. No new refund or transfer.');
    if not coalesce((result->>'ok')::boolean,false) then raise exception 'REVIEW_CLOSE_FAILED'; end if;
  end loop;

  -- Correct only the malformed visibility fixture from the earlier session.
  -- Preserve the order and immutable attribution; record the correction in audit.
  select * into o from public.orders where id='TEST-FR-20261208' for update;
  if o.payment_review_required then
    if o.payment_reference is not null or o.paypal_order_id is not null or coalesce(o.refunded_amount,0)<>0
      or exists(select 1 from public.order_items where order_id=o.id)
      or exists(select 1 from public.order_shipments where order_id=o.id)
      or exists(select 1 from public.paypal_refunds where order_id=o.id)
      or exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id where a.order_id=o.id)
      or o.payment_error is distinct from 'DA041 fulfilment review test' then raise exception 'VISIBILITY_FIXTURE_CHANGED'; end if;
    previous:=jsonb_build_object('status',o.status,'payment_status',o.payment_status,'paid_amount',o.paid_amount,'payment_review_required',o.payment_review_required);
    update public.orders set status='cancelled',payment_status='unpaid',paid_amount=null,paid_currency=null,paid_at=null,
      payment_review_required=false,payment_error='Retired malformed staging visibility fixture: no payment or goods ever existed' where id=o.id;
    insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
    values(auth.uid(),'staging_fixture_retired','order',o.id,
      'Earlier test-only row had paid=true but no payment reference, items, shipments or commission. Preserve record; correct synthetic state without inventing refund or delivery evidence.',
      previous,jsonb_build_object('status','cancelled','payment_status','unpaid','paid_amount',null,'payment_review_required',false,'simulation',true));
  end if;
end $$;
select jsonb_build_object('simulation',true,'reviews_remaining',(select count(*) from public.orders where payment_review_required),
  'closed',(select jsonb_agg(jsonb_build_object('id',id,'status',status,'held',payment_review_required)) from public.orders
    where id in ('ORD-20261206-DA041','ORD-20261207-8BFFD','ORD-20261207-E8FCC','TEST-FR-20261208')),
  'return_hold',(select commission_return_hold_days from public.affiliate_program_settings where id)) as recovery;
commit;
