-- Existing RLS policies restrict orders and items to the buyer's own rows or
-- administrators. Table privileges are also required before PostgREST evaluates
-- those policies for the admin order and payment reconciliation screens.
GRANT SELECT ON public.orders, public.order_items TO authenticated;
