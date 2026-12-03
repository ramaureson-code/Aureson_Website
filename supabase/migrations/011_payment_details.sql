-- 011: payment details for transaction history (customer Payment history, Admin -> Payments).
-- Records how each payment was made (upi, card, netbanking, wallet, emi, paylater) and when it was confirmed,
-- and keeps the latest failure reason when a customer retries. Run ONCE, after 010. Safe to re-run.

alter table public.payments add column if not exists method text;
alter table public.payments add column if not exists paid_at timestamptz;
update public.payments set paid_at = updated_at where status = 'paid' and paid_at is null;
create index if not exists payments_created_idx on public.payments(created_at desc);

-- Same behaviour as in 010, plus p_method and paid_at. Old three-argument calls still work (p_method defaults to null).
drop function if exists public.mark_payment_paid(text, text, bigint);
create or replace function public.mark_payment_paid(p_rzp_order_id text, p_rzp_payment_id text, p_amount_paise bigint, p_method text default null)
returns text language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; ord public.orders%rowtype; c public.coupons%rowtype;
begin
  select * into pay from public.payments where razorpay_order_id = p_rzp_order_id for update;
  if not found then raise exception 'payment not found'; end if;
  if pay.status = 'paid' then return 'already_paid'; end if;
  if pay.amount_paise <> p_amount_paise then raise exception 'amount mismatch'; end if;

  select * into ord from public.orders where id = pay.order_id for update;
  update public.payments
     set status = 'paid', razorpay_payment_id = p_rzp_payment_id, failure_reason = null, paid_at = now(),
         method = coalesce(nullif(left(p_method, 30), ''), method)
   where id = pay.id;

  if ord.status in ('paid','processing','shipped','delivered') then
    return 'already_paid';
  end if;

  if ord.status in ('cancelled','refunded') then
    update public.orders set admin_note = concat_ws(E'\n', nullif(admin_note, ''),
      format('[payment] %s was captured after this order was %s. Refund it in Razorpay, or reinstate the order.',
             p_rzp_payment_id, ord.status))
     where id = ord.id;
    return 'review';
  end if;

  update public.orders
     set status = 'paid',
         admin_note = case when ord.status = 'expired'
                           then concat_ws(E'\n', nullif(admin_note, ''), '[payment] Paid after the order had expired. It was reinstated.')
                           else admin_note end
   where id = ord.id;

  if ord.coupon_code is not null then
    select * into c from public.coupons where code = ord.coupon_code for update;
    if found then
      update public.coupons set used_count = used_count + 1 where id = c.id;
      if c.max_uses is not null and c.used_count >= c.max_uses then
        update public.orders set admin_note = concat_ws(E'\n', nullif(admin_note, ''),
          format('[coupon] %s had already been used %s of %s times when this payment arrived. The discount was honoured.',
                 c.code, c.used_count, c.max_uses))
         where id = ord.id;
      end if;
    end if;
  end if;
  return 'paid';
end $$;

-- A failed attempt records the reason (and method). A later failed retry replaces it; a paid payment is never touched.
drop function if exists public.mark_payment_failed(text, text);
create or replace function public.mark_payment_failed(p_rzp_order_id text, p_reason text, p_method text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments
     set status = 'failed', failure_reason = left(coalesce(p_reason, ''), 300),
         method = coalesce(nullif(left(p_method, 30), ''), method)
   where razorpay_order_id = p_rzp_order_id and status in ('created', 'failed');
end $$;

revoke all on function public.mark_payment_paid(text, text, bigint, text) from public, anon, authenticated;
revoke all on function public.mark_payment_failed(text, text, text) from public, anon, authenticated;
grant execute on function public.mark_payment_paid(text, text, bigint, text) to service_role;
grant execute on function public.mark_payment_failed(text, text, text) to service_role;
