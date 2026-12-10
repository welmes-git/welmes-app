-- ISOLATED STAGING ONLY: synthetic receipt/delivery, no money or carrier call.
-- Execute only with --project-ref zkzxrpfmoskwhitkaudu. The fixture is the
-- browser-created order belonging to the new QA partner, never a live order.
begin;
select set_config('request.jwt.claim.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
select set_config('request.jwt.sub','4c309c07-3a3e-43ac-aa71-95c2a8588516',true);
do $$
declare
  o public.orders%rowtype;
  shipment jsonb;
  event record;
  result jsonb;
  original_hold integer;
  availability_id uuid;
begin
  select * into o from public.orders where id='ORD-20261208-4D115' for update;
  if o.po_number is distinct from 'STAGING-GOLDEN-20261208' or o.total is distinct from 50000
    or not exists(select 1 from public.affiliate_order_attributions a where a.order_id=o.id
      and a.partner_id='828fbd20-e168-4937-9b08-7fcdb76f48c8')
    or not exists(select 1 from public.members m where m.id=o.member_id and m.email='welmes-test-admin-a@example.test') then
    raise exception 'WRONG_SYNTHETIC_FIXTURE';
  end if;
  if o.payment_status<>'unpaid' or o.fulfilment_revision<>0 then raise exception 'FIXTURE_ALREADY_ADVANCED'; end if;
  select h.current_record_id into availability_id
  from public.supply_condition_heads h
  where h.kind='availability' and h.product_id=900001 and h.set_option_id='S'
    and h.source_key='synthetic-staging-payout-20261207';
  if availability_id is null then raise exception 'STAGING_AVAILABILITY_NOT_FOUND'; end if;
  perform public.product_review_api(jsonb_build_object(
    'action','save','product_id',900001,'kind','clearance','destination','KR','transport_mode','air',
    'expected_revision',0,'request_key',gen_random_uuid(),'checked_at',now()-interval '1 minute',
    'valid_until',now()+interval '1 day','body',jsonb_build_object(
      'export_status','VERIFIED','import_status','VERIFIED','carriage_status','VERIFIED',
      'carrier','STAGING-SIMULATED-CARRIER','export_evidence','Synthetic QA only; no regulatory approval',
      'import_evidence','Synthetic QA only; no actual import',
      'carriage_evidence','Synthetic QA only; no real carriage')));
  result:=public.record_wire_payment(o.id,'STAGING-SIMULATED-WIRE-4D115',50000,'JPY',now(),0,0);
  if not coalesce((result->>'accepted')::boolean,false) then raise exception 'SYNTHETIC_RECEIPT_FAILED:%',result; end if;
  shipment:=public.order_fulfilment_api(jsonb_build_object(
    'order_id',o.id,'request_key',gen_random_uuid(),'action','ship','expected_revision',0,
    'carrier','STAGING-SIMULATED-CARRIER','tracking_number','STAGING-SIMULATED-4D115',
    'transport_mode','air','shipped_at',now(),
    'checks',jsonb_build_object(
      'allocation',jsonb_build_object('confirmed',true,'reference','Synthetic QA allocation only'),
      'export_review',jsonb_build_object('confirmed',true,'reference','Synthetic QA export review only'),
      'packing',jsonb_build_object('confirmed',true,'reference','Synthetic QA packing only')),
    'lines',jsonb_build_array(jsonb_build_object('order_item_id',9,'quantity',5,
      'supply_evidence_id',availability_id,
      'allocation_reference','Synthetic QA only; no physical dispatch'))));
  perform public.order_fulfilment_api(jsonb_build_object(
    'order_id',o.id,'request_key',gen_random_uuid(),'action','delivery','expected_revision',1,
    'shipment_id',shipment->>'shipment_id','status','delivered','event_at',now(),
    'evidence_reference','STAGING SIMULATION: no physical delivery; financial lifecycle test only'));
  select commission_return_hold_days into original_hold from public.affiliate_program_settings where id for update;
  perform public.affiliate_set_return_hold_days(0,'Isolated staging QA only: zero-day test within this transaction; restored before commit');
  perform public.affiliate_enqueue_due_confirmations();
  for event in select e.id from public.affiliate_outbox e where
    (e.event_type='affiliate_order_paid' and e.aggregate_id=o.id) or
    (e.event_type='affiliate_commission_confirmation_due' and e.payload->>'order_line_id'='9')
    order by e.id for update
  loop
    update public.affiliate_outbox set status='processing',locked_at=now(),attempts=attempts+1 where id=event.id;
    result:=public.finish_affiliate_outbox(event.id);
    if not coalesce((result->>'ok')::boolean,false) then raise exception 'SYNTHETIC_OUTBOX_FAILED:%',result; end if;
  end loop;
  update public.affiliate_program_settings
  set commission_return_hold_days=original_hold,updated_at=now(),updated_by='4c309c07-3a3e-43ac-aa71-95c2a8588516'
  where id;
  if (public.affiliate_partner_balance('828fbd20-e168-4937-9b08-7fcdb76f48c8')->>'available_minor')::bigint<>1000 then
    raise exception 'SYNTHETIC_BALANCE_MISMATCH';
  end if;
end $$;
select jsonb_build_object('order_id','ORD-20261208-4D115','simulation',true,
  'balance',public.affiliate_partner_balance('828fbd20-e168-4937-9b08-7fcdb76f48c8'),
  'return_hold_restored',(select commission_return_hold_days from public.affiliate_program_settings where id)) as fixture_result;
commit;
