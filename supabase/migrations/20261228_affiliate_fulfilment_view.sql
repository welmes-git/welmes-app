-- Fulfilment review queue view
-- Shows orders requiring fulfilment review after refunds

begin;

create or replace view public.affiliate_fulfilment_reviews
  with (security_invoker=true) as
select
  o.id as order_id,
  o.payment_status,
  o.paid_amount,
  o.refunded_amount,
  o.refund_currency,
  o.payment_error,
  o.payment_review_required,
  o.created_at,
  o.paid_at,
  aoa.partner_id,
  aoa.link_id
from public.orders o
join public.affiliate_order_attributions aoa on aoa.order_id = o.id
where o.payment_review_required = true
  and (select public.is_admin())
order by o.created_at desc;

comment on view public.affiliate_fulfilment_reviews is
  'Orders requiring fulfilment review after refunds - admin-only view with inline security check';

grant select on public.affiliate_fulfilment_reviews to authenticated;

commit;
