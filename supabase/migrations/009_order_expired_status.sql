-- 009: new order status 'expired' for online orders that were never paid.
-- Kept in its own file on purpose: Postgres cannot use a new enum value inside the same transaction that adds it,
-- and 010 uses it. Run this file on its own, then 010. Safe to re-run.
alter type public.order_status add value if not exists 'expired';
