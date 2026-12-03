-- 010: backend hardening. Run ONCE, after 009. Written to be safe to re-run.
--
--   1. One stock path: a status trigger takes stock when an order becomes paid and puts it back on cancel/refund/expiry.
--      Manual orders in pending_payment no longer take stock (TESTING.md: "Awaiting payment ... stock unchanged").
--   2. Atomic checkout: create_online_order() inserts the order, its items, the 30-minute stock hold and the coupon hold
--      in one transaction.
--   3. Coupons: uses are held at checkout and counted under a row lock at payment, so max_uses cannot be passed silently.
--   4. Late payments: a payment for an expired order reinstates it; a payment for a cancelled order is flagged for review.
--   5. Invoice numbers only for paid statuses; the trigger runs with owner rights.
--   6. Rate limits, enquiry upload tickets (signed uploads, no more anonymous writes to the bucket), no SVG uploads.
--   7. Admins can change only status / courier / tracking / note on orders from the browser, not the money columns.

-- =====================================================================================================================
-- 1. Orders: payment hold
-- =====================================================================================================================
alter table public.orders add column if not exists hold_expires_at timestamptz;
comment on column public.orders.hold_expires_at is
  'Online orders: when the stock and coupon hold taken at checkout ends (30 minutes after the order was created).';
create index if not exists orders_pending_online_idx on public.orders(created_at)
  where status = 'pending_payment' and source = 'online';
create index if not exists orders_coupon_hold_idx on public.orders(coupon_code, hold_expires_at)
  where status = 'pending_payment' and coupon_code is not null;

-- =====================================================================================================================
-- 2. Stock: one place that takes stock, one place that gives it back
-- =====================================================================================================================

-- Takes an order's stock. Returns a description of any shortfall, or null.
--   p_strict = true : raise 'out_of_stock:<available>' instead (manual orders: the admin fixes stock first)
--   p_strict = false: take what is there and report the rest (online orders: the customer has already paid)
create or replace function public.apply_order_stock(p_order uuid, p_strict boolean, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare r record; avail int; short text;
begin
  for r in
    select oi.variant_id as vid, v.product_id as pid, p.made_to_order as mto, sum(oi.quantity)::int as q,
           min(oi.product_name) as pname, min(oi.size) as size, min(oi.color) as color
      from public.order_items oi
      join public.product_variants v on v.id = oi.variant_id
      join public.products p on p.id = v.product_id
     where oi.order_id = p_order
     group by oi.variant_id, v.product_id, p.made_to_order
     order by oi.variant_id                                   -- same lock order everywhere: no deadlocks
  loop
    if not r.mto then
      select stock into avail from public.product_variants where id = r.vid for update;
      if avail < r.q then
        if p_strict then raise exception 'out_of_stock:%', avail; end if;
        short := concat_ws('; ', short, format('%s (%s/%s) needed %s, only %s in stock', r.pname, r.color, r.size, r.q, avail));
      end if;
      update public.product_variants set stock = greatest(stock - r.q, 0) where id = r.vid;
      insert into public.inventory_movements(variant_id, delta, reason, order_id)
        values (r.vid, -least(r.q, avail), p_reason, p_order);
    end if;
    update public.products set sold_count = sold_count + r.q where id = r.pid;
  end loop;
  return short;
end $$;

-- Gives back exactly what this order took (the net of its inventory movements), so a cancel / reinstate / cancel cycle
-- or a short online order never creates stock out of thin air.
create or replace function public.restore_order_stock(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select m.variant_id as vid, (-sum(m.delta))::int as q
      from public.inventory_movements m
      join public.product_variants v on v.id = m.variant_id
      join public.products p on p.id = v.product_id
     where m.order_id = p_order and not p.made_to_order
     group by m.variant_id
    having sum(m.delta) < 0
     order by m.variant_id
  loop
    update public.product_variants set stock = stock + r.q where id = r.vid;
    insert into public.inventory_movements(variant_id, delta, reason, order_id) values (r.vid, r.q, 'order_cancelled', p_order);
  end loop;
end $$;

-- Fires on every status change, from any path: payment confirmation, Admin -> Orders, manual orders, the expiry job.
create or replace function public.orders_status_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare short text;
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status in ('paid','processing','shipped','delivered') and not old.stock_deducted then
    short := public.apply_order_stock(new.id, new.source = 'manual',
                                      case when new.source = 'manual' then 'manual_order' else 'order_paid' end);
    new.stock_deducted := true;
    if short is not null then
      new.admin_note := concat_ws(E'\n', nullif(new.admin_note, ''), '[stock] Sold more than was in stock: ' || short);
    end if;
  elsif new.status in ('cancelled','refunded','expired') and old.stock_deducted then
    perform public.restore_order_stock(new.id);
    new.stock_deducted := false;
  end if;
  if new.status <> 'pending_payment' then
    delete from public.stock_reservations where order_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists orders_restock on public.orders;
drop function if exists public.restore_stock_on_cancel();
drop trigger if exists orders_apply_stock on public.orders;
-- Named so it fires before orders_invoice (triggers fire in name order): a refused manual order never uses up an invoice number.
create trigger orders_apply_stock before update of status on public.orders
  for each row execute function public.orders_status_stock();

-- =====================================================================================================================
-- 3. Invoice numbers: only paid statuses get one; runs with owner rights (Admin -> Orders changes status from the browser)
-- =====================================================================================================================
create or replace function public.assign_invoice_number() returns trigger
language plpgsql security definer set search_path = public as $$
declare y int; fy text; ist timestamp := (now() at time zone 'Asia/Kolkata');
begin
  if new.invoice_number is null and new.status in ('paid','processing','shipped','delivered') then
    y := extract(year from ist)::int;
    if extract(month from ist) < 4 then y := y - 1; end if;       -- Indian financial year starts in April
    fy := lpad((y % 100)::text, 2, '0') || lpad(((y + 1) % 100)::text, 2, '0');
    new.invoice_number := 'AUR/' || fy || '/' || lpad(nextval('public.invoice_seq')::text, 5, '0');
  end if;
  return new;
end $$;

-- =====================================================================================================================
-- 4. Checkout: order + items + stock hold + coupon hold in one transaction
-- =====================================================================================================================
drop function if exists public.reserve_stock(uuid, uuid, jsonb, int);

-- Holds stock for a pending order. Raises 'out_of_stock:<available>' if a line cannot be covered.
create or replace function public.reserve_order_stock(p_order uuid, p_minutes int)
returns void language plpgsql security definer set search_path = public as $$
declare r record; avail int;
begin
  for r in
    select oi.variant_id as vid, sum(oi.quantity)::int as q
      from public.order_items oi
     where oi.order_id = p_order and oi.variant_id is not null
     group by oi.variant_id
     order by oi.variant_id
  loop
    select v.stock into avail
      from public.product_variants v join public.products p on p.id = v.product_id
     where v.id = r.vid and not p.made_to_order
       for update of v;
    if not found then continue; end if;                      -- made to order: nothing to hold
    select avail - coalesce(sum(sr.quantity), 0) into avail
      from public.stock_reservations sr join public.orders o on o.id = sr.order_id
     where sr.variant_id = r.vid and sr.expires_at > now() and o.status = 'pending_payment' and sr.order_id <> p_order;
    if avail < r.q then raise exception 'out_of_stock:%', greatest(avail, 0); end if;
    insert into public.stock_reservations(order_id, variant_id, quantity, expires_at)
      values (p_order, r.vid, r.q, now() + make_interval(mins => p_minutes));
  end loop;
end $$;

-- Called by the create-razorpay-order function with prices it has just computed from the database.
-- Raises: out_of_stock:<n> | coupon_invalid | coupon_used_up | user_required | items_required
create or replace function public.create_online_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user    uuid := nullif(p->>'user_id', '')::uuid;
  v_minutes int  := coalesce((p->>'hold_minutes')::int, 30);
  v_code    text := nullif(upper(trim(coalesce(p->>'coupon_code', ''))), '');
  v_order uuid; v_number text; c public.coupons%rowtype; held int;
begin
  if v_user is null then raise exception 'user_required'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'items_required';
  end if;

  -- The customer is starting again: their earlier unpaid checkouts stop holding stock and coupons.
  update public.orders set hold_expires_at = now()
   where user_id = v_user and status = 'pending_payment' and hold_expires_at > now();
  delete from public.stock_reservations sr using public.orders o
   where sr.order_id = o.id and o.user_id = v_user and o.status = 'pending_payment';
  delete from public.stock_reservations where expires_at < now() - interval '1 day';

  insert into public.orders(user_id, source, payment_method, subtotal, shipping, total, discount_total, coupon_code,
                            shipping_address, contact_email, contact_phone, hold_expires_at)
  values (v_user, 'online', 'razorpay', (p->>'subtotal')::numeric, (p->>'shipping')::numeric, (p->>'total')::numeric,
          coalesce((p->>'discount_total')::numeric, 0), v_code, p->'address',
          nullif(p->>'email', ''), nullif(p->>'phone', ''), now() + make_interval(mins => v_minutes))
  returning id, order_number into v_order, v_number;

  insert into public.order_items(order_id, variant_id, product_name, size, color, unit_price, list_price, quantity, image_url)
  select v_order, (e->>'variant_id')::uuid, e->>'product_name', e->>'size', e->>'color', (e->>'unit_price')::numeric,
         coalesce((e->>'list_price')::numeric, (e->>'unit_price')::numeric), (e->>'quantity')::int, nullif(e->>'image_url', '')
    from jsonb_array_elements(p->'items') e;

  perform public.reserve_order_stock(v_order, v_minutes);

  if v_code is not null then
    select * into c from public.coupons where code = v_code for update;   -- one checkout at a time per coupon
    if not found or not c.is_active or (c.expires_at is not null and c.expires_at < now()) then
      raise exception 'coupon_invalid';
    end if;
    if c.max_uses is not null then
      select count(*) into held from public.orders
       where coupon_code = v_code and status = 'pending_payment' and hold_expires_at > now() and id <> v_order;
      if c.used_count + held >= c.max_uses then raise exception 'coupon_used_up'; end if;
    end if;
  end if;

  return jsonb_build_object('id', v_order, 'order_number', v_number);
end $$;

-- =====================================================================================================================
-- 5. Payment confirmation (verify-payment, razorpay-webhook, housekeeping). Atomic and idempotent.
--    Returns 'paid' (first confirmation: send emails) | 'already_paid' | 'review' (money for a cancelled order)
-- =====================================================================================================================
create or replace function public.mark_payment_paid(p_rzp_order_id text, p_rzp_payment_id text, p_amount_paise bigint)
returns text language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; ord public.orders%rowtype; c public.coupons%rowtype;
begin
  select * into pay from public.payments where razorpay_order_id = p_rzp_order_id for update;
  if not found then raise exception 'payment not found'; end if;
  if pay.status = 'paid' then return 'already_paid'; end if;
  if pay.amount_paise <> p_amount_paise then raise exception 'amount mismatch'; end if;

  select * into ord from public.orders where id = pay.order_id for update;
  update public.payments set status = 'paid', razorpay_payment_id = p_rzp_payment_id, failure_reason = null where id = pay.id;

  if ord.status in ('paid','processing','shipped','delivered') then
    return 'already_paid';                       -- an admin had marked it paid already; the payment is now recorded too
  end if;

  if ord.status in ('cancelled','refunded') then -- the money arrived for an order that is no longer wanted
    update public.orders set admin_note = concat_ws(E'\n', nullif(admin_note, ''),
      format('[payment] %s was captured after this order was %s. Refund it in Razorpay, or reinstate the order.',
             p_rzp_payment_id, ord.status))
     where id = ord.id;
    return 'review';
  end if;

  -- pending_payment, or expired (paid after the hold ran out): the order goes through.
  -- The status triggers take the stock and issue the invoice number.
  update public.orders
     set status = 'paid',
         admin_note = case when ord.status = 'expired'
                           then concat_ws(E'\n', nullif(admin_note, ''), '[payment] Paid after the order had expired. It was reinstated.')
                           else admin_note end
   where id = ord.id;

  -- Count the coupon use under a row lock. If the limit was already reached (a late payment whose hold had expired),
  -- the customer has paid the discounted price, so the order stands and the admin is told.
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

-- =====================================================================================================================
-- 6. Manual orders. pending_payment takes no stock and gets no invoice; stock is taken when the order becomes paid
--    (here, or later in Admin -> Orders). Raises out_of_stock:<n> and saves nothing if stock is short.
-- =====================================================================================================================
create or replace function public.create_manual_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_status public.order_status := coalesce(nullif(p->>'status', ''), 'paid')::public.order_status;
  v_order uuid; v_number text;
begin
  if v_status not in ('pending_payment','paid','processing','shipped','delivered') then raise exception 'invalid_status'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'items_required';
  end if;

  -- Inserted as pending first, so stock and the invoice number go through the same status triggers as every order.
  insert into public.orders(user_id, source, payment_method, status, subtotal, shipping, total, discount_total,
                            shipping_address, contact_email, contact_phone, admin_note)
  values (null, 'manual', p->>'payment_method', 'pending_payment', (p->>'subtotal')::numeric, (p->>'shipping')::numeric,
          (p->>'total')::numeric, coalesce((p->>'discount_total')::numeric, 0), p->'address',
          nullif(p->>'email', ''), nullif(p->>'phone', ''), nullif(p->>'note', ''))
  returning id, order_number into v_order, v_number;

  insert into public.order_items(order_id, variant_id, product_name, size, color, unit_price, list_price, quantity, image_url)
  select v_order, (e->>'variant_id')::uuid, e->>'product_name', e->>'size', e->>'color', (e->>'unit_price')::numeric,
         coalesce((e->>'list_price')::numeric, (e->>'unit_price')::numeric), (e->>'quantity')::int, nullif(e->>'image_url', '')
    from jsonb_array_elements(p->'items') e;

  if v_status <> 'pending_payment' then
    update public.orders set status = v_status where id = v_order;
  end if;
  return jsonb_build_object('id', v_order, 'order_number', v_number);
end $$;

-- =====================================================================================================================
-- 7. Rate limits (enquiries, newsletter sign-up, upload tickets). Fixed windows; old rows purged by housekeeping.
-- =====================================================================================================================
create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;          -- no policies: service role only
revoke all on public.rate_limits from anon, authenticated;

-- true = allowed. Counts this call.
create or replace function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds); n int;
begin
  insert into public.rate_limits as rl (key, window_start, hits) values (left(p_key, 200), w, 1)
  on conflict (key, window_start) do update set hits = rl.hits + 1
  returning hits into n;
  return n <= p_max;
end $$;

-- =====================================================================================================================
-- 8. Enquiry uploads: the enquiry-upload-url function hands out signed upload URLs and records them here;
--    submit-enquiry only accepts paths from this table. Unclaimed files are deleted by housekeeping after a day.
-- =====================================================================================================================
create table if not exists public.enquiry_uploads (
  path text primary key check (path ~ '^incoming/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'),
  content_type text not null,
  enquiry_id uuid references public.enquiries(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists enquiry_uploads_unclaimed_idx on public.enquiry_uploads(created_at) where enquiry_id is null;
alter table public.enquiry_uploads enable row level security;      -- no policies: service role only
revoke all on public.enquiry_uploads from anon, authenticated;

-- No SVG (it can carry scripts that run when an admin opens it). 10 MB per file stays.
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
 where id = 'enquiry-uploads';
-- Anonymous visitors no longer write to the bucket directly; uploads go through signed URLs.
drop policy if exists "enquiry_uploads_insert" on storage.objects;
-- Public buckets are served by public URL without a read policy. This one only let anyone list every file.
drop policy if exists "product-media public read" on storage.objects;

-- =====================================================================================================================
-- 9. Newsletter campaigns: record progress, so a send that times out is visible
-- =====================================================================================================================
alter table public.newsletter_campaigns add column if not exists status text not null default 'sent';
alter table public.newsletter_campaigns add column if not exists recipient_count int not null default 0;
do $$ begin
  alter table public.newsletter_campaigns add constraint newsletter_campaigns_status_chk
    check (status in ('sending','sent','partial','failed'));
exception when duplicate_object then null; end $$;

-- =====================================================================================================================
-- 10. Housekeeping (called by the scheduled `housekeeping` function)
-- =====================================================================================================================
create or replace function public.purge_housekeeping()
returns jsonb language plpgsql security definer set search_path = public as $$
declare a int; b int; c int;
begin
  delete from public.rate_limits where window_start < now() - interval '1 day';
  get diagnostics a = row_count;
  delete from public.stock_reservations sr using public.orders o
   where sr.order_id = o.id and (o.status <> 'pending_payment' or sr.expires_at < now() - interval '1 day');
  get diagnostics b = row_count;
  delete from public.webhook_events where processed and received_at < now() - interval '90 days';
  get diagnostics c = row_count;
  return jsonb_build_object('rate_limits', a, 'stock_reservations', b, 'webhook_events', c);
end $$;

-- =====================================================================================================================
-- 11. Privileges
-- =====================================================================================================================
-- Admin -> Orders may change only these columns. Totals, items and invoice numbers are fixed once an order exists:
-- to correct money, cancel the order and record a new manual one.
revoke update on public.orders from authenticated;
grant update (status, courier, tracking_number, admin_note) on public.orders to authenticated;

-- Order and invoice numbers are only drawn by owner-rights functions and triggers.
revoke all on sequence public.order_number_seq, public.invoice_seq from anon, authenticated;

-- Every SECURITY DEFINER function here is for the service role only (Supabase grants new functions to everyone).
do $$ declare f text; begin
  foreach f in array array[
    'public.apply_order_stock(uuid,boolean,text)', 'public.restore_order_stock(uuid)', 'public.orders_status_stock()',
    'public.assign_invoice_number()', 'public.reserve_order_stock(uuid,integer)', 'public.create_online_order(jsonb)',
    'public.mark_payment_paid(text,text,bigint)', 'public.create_manual_order(jsonb)',
    'public.hit_rate_limit(text,integer,integer)', 'public.purge_housekeeping()'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'public.create_online_order(jsonb)', 'public.mark_payment_paid(text,text,bigint)', 'public.create_manual_order(jsonb)',
    'public.hit_rate_limit(text,integer,integer)', 'public.purge_housekeeping()'
  ] loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
