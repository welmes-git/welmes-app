begin;

-- Payout start locks the partner before reading the order review fields.
-- Take that same lock until the payment/dispute transaction commits.
create function public.affiliate_lock_order_review_partner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.affiliate_accounts p
    join public.affiliate_order_attributions a on a.partner_id = p.id
   where a.order_id = new.id
   for update of p;
  return new;
end;
$$;

revoke all on function public.affiliate_lock_order_review_partner() from public, anon, authenticated;
create trigger affiliate_order_review_partner_lock
before update of payment_review_required, dispute_status on public.orders
for each row when (
  old.payment_review_required is distinct from new.payment_review_required
  or old.dispute_status is distinct from new.dispute_status
) execute function public.affiliate_lock_order_review_partner();

commit;
