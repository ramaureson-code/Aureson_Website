// Database tests: runs every migration on a real Postgres (PGlite, in-process, no Docker) with a small Supabase stand-in,
// then checks the money paths, stock, invoices, coupons and row-level security.
// Run with: npm run test:db
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

// Which generation of Supabase default privileges to imitate (see scripts/db/supabase-shim.sql).
const MODE = process.argv.includes('--legacy') || process.env.SHIM_DEFAULTS === 'legacy' ? 'legacy' : 'secure';
const DEFAULTS = {
  secure: `alter default privileges in schema public grant truncate, references, trigger on tables to anon, authenticated, service_role;
           alter default privileges in schema public revoke execute on functions from public;`,
  legacy: `alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
           alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
           alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`,
}[MODE];
const db = await PGlite.create({ extensions: { pgcrypto } });
const shim = readFileSync('scripts/db/supabase-shim.sql', 'utf8');
if (!/^__DEFAULTS__$/m.test(shim)) throw new Error('supabase-shim.sql: placeholder line __DEFAULTS__ not found');
await db.exec(shim.replace(/^__DEFAULTS__$/m, DEFAULTS));
console.log(`Supabase default privileges: ${MODE}`);
for (const f of readdirSync('supabase/migrations').filter((x) => x.endsWith('.sql')).sort()) {
  try { await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8')); }
  catch (e) { console.error(`Migration ${f} failed: ${(e as Error).message}`); process.exit(1); }
}
// The optional demo data must keep working against the current schema too.
await db.exec(readFileSync('supabase/samples/sample_products.sql', 'utf8'));
console.log('migrations and sample data applied');

// ---------------------------------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------------------------------
type Row = Record<string, any>;
const sql = async (text: string, params: unknown[] = []): Promise<Row[]> => (await db.query<Row>(text, params)).rows;
const one = async (text: string, params: unknown[] = []): Promise<Row> => (await sql(text, params))[0];

type Who = 'anon' | 'service' | { user: string };
/** Runs fn as a database role, the way PostgREST would: anon, a signed-in user (authenticated + JWT sub), or service_role. */
async function as<T>(who: Who, fn: () => Promise<T>): Promise<T> {
  const role = who === 'anon' ? 'anon' : who === 'service' ? 'service_role' : 'authenticated';
  const sub = typeof who === 'object' ? who.user : '';
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub]);
  await db.exec(`set role ${role}`);
  const out = await fn();                       // on error the caller's savepoint / rollback restores the role
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  return out;
}
async function rejects(fn: () => Promise<unknown>, re: RegExp): Promise<void> {
  await db.exec('savepoint expect_error');
  try { await fn(); } catch (e) {
    await db.exec('rollback to savepoint expect_error');
    const msg = (e as Error).message;
    if (!re.test(msg)) throw new Error(`expected an error matching ${re}, got: ${msg}`);
    return;
  }
  await db.exec('release savepoint expect_error');
  throw new Error(`expected an error matching ${re}, but it succeeded`);
}
/** Rows visible to `who`, or 0 if the table is not even readable. */
async function visible(who: Who, table: string): Promise<number> {
  await db.exec('savepoint vis');
  try { const r = await as(who, () => one(`select count(*)::int as n from ${table}`)); await db.exec('release savepoint vis'); return r.n; }
  catch (e) {
    await db.exec('rollback to savepoint vis');
    if (/permission denied/.test((e as Error).message)) return 0;
    throw e;
  }
}

let passed = 0; let failed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await db.exec('begin');
  try { await fn(); passed++; console.log('ok -', name); }
  catch (e) { failed++; console.log('FAIL -', name, '\n      ', (e as Error).message); }
  finally { await db.exec('rollback'); await db.exec('reset role'); }
}

// ---------------------------------------------------------------------------------------------------------------------
// fixtures (committed once; every test runs in its own transaction that is rolled back)
// ---------------------------------------------------------------------------------------------------------------------
const ADMIN = '00000000-0000-4000-8000-0000000000a1';
const C1 = '00000000-0000-4000-8000-0000000000c1';
const C2 = '00000000-0000-4000-8000-0000000000c2';
const P1 = '00000000-0000-4000-8000-000000000101'; // tracked stock
const P2 = '00000000-0000-4000-8000-000000000102'; // made to order
const P3 = '00000000-0000-4000-8000-000000000103'; // inactive
const V1 = '00000000-0000-4000-8000-000000000201'; // P1, stock 5
const V2 = '00000000-0000-4000-8000-000000000202'; // P1, stock 1
const V3 = '00000000-0000-4000-8000-000000000203'; // P2 (made to order), stock 0
const PRICE = 500;

await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${ADMIN}', 'admin@example.com', '{"full_name":"Admin"}'),
    ('${C1}', 'c1@example.com', '{"full_name":"Customer One","phone":"9000000001"}'),
    ('${C2}', 'c2@example.com', '{"full_name":"Customer Two"}');
  update public.profiles set role = 'admin' where id = '${ADMIN}';
  insert into public.products (id, slug, name, price, is_active, made_to_order) values
    ('${P1}', 'test-tee', 'Test Tee', ${PRICE}, true, false),
    ('${P2}', 'test-mto', 'Test Made To Order', ${PRICE}, true, true),
    ('${P3}', 'test-hidden', 'Hidden Tee', ${PRICE}, false, false);
  insert into public.product_variants (id, product_id, size, color, stock) values
    ('${V1}', '${P1}', 'M', 'Black', 5), ('${V2}', '${P1}', 'L', 'Red', 1), ('${V3}', '${P2}', 'M', 'Grey', 0);
  insert into public.coupons (code, kind, value, max_uses) values ('ONE', 'percent', 10, 1), ('MANY', 'flat', 50, null);
  insert into public.coupons (code, kind, value, is_active) values ('OFF', 'percent', 10, false);
  insert into public.coupons (code, kind, value, expires_at) values ('OLD', 'percent', 10, now() - interval '1 day');
  insert into public.reviews (customer_name, text, rating, is_approved) values ('A', 'shown', 5, true), ('B', 'hidden', 1, false);
  insert into public.webhook_events (event_id, event_type, processed) values ('evt_1', 'payment.captured', true);
  insert into public.subscribers (email, is_subscribed) values ('s@example.com', true);
  insert into public.enquiries (type, name, phone) values ('contact', 'Visitor', '9000000009');
  insert into public.rate_limits (key, window_start, hits) values ('k', now(), 1);
`);

interface Line { v: string; q: number }
const items = (lines: Line[]) => lines.map((l) => ({ variant_id: l.v, product_name: 'Test Tee', size: 'M', color: 'Black', unit_price: PRICE, list_price: PRICE, quantity: l.q }));
const total = (lines: Line[]) => lines.reduce((s, l) => s + l.q * PRICE, 0);
const address = { name: 'Customer', phone: '9000000001', line1: '1 Street', city: 'Tiruppur', state: 'Tamil Nadu', pincode: '641601' };

/** What create-razorpay-order does: create_online_order + the payments row. Returns the order id. */
async function checkout(user: string, lines: Line[], coupon?: string): Promise<string> {
  const r = await as('service', () => one(`select public.create_online_order($1::jsonb) as r`, [JSON.stringify({
    user_id: user, items: items(lines), subtotal: total(lines), shipping: 0, total: total(lines), discount_total: 0,
    coupon_code: coupon ?? null, address, email: 'c@example.com', phone: '9000000001', hold_minutes: 30,
  })]));
  const id = r.r.id as string;
  await as('service', () => sql(`insert into public.payments (order_id, razorpay_order_id, amount_paise) values ($1, $2, $3)`, [id, `rzp_${id}`, total(lines) * 100]));
  return id;
}
const pay = (orderId: string, paise: number) =>
  as('service', () => one(`select public.mark_payment_paid($1, $2, $3) as r`, [`rzp_${orderId}`, `pay_${orderId}`, paise])).then((x) => x.r as string);
const manual = (status: string, lines: Line[]) => as('service', () => one(`select public.create_manual_order($1::jsonb) as r`, [JSON.stringify({
  status, payment_method: 'cash', subtotal: total(lines), shipping: 0, total: total(lines), discount_total: 0,
  address, email: '', phone: '9000000001', note: '', items: items(lines),
})])).then((x) => x.r.id as string);
const stock = async (v: string) => (await one(`select stock from public.product_variants where id = $1`, [v])).stock as number;
const order = (id: string) => one(`select * from public.orders where id = $1`, [id]);
const holds = async (id: string) => (await one(`select count(*)::int as n from public.stock_reservations where order_id = $1`, [id])).n as number;
const expire = (id: string) => as('service', () => sql(`update public.orders set status = 'expired' where id = $1 and status = 'pending_payment'`, [id]));

// ---------------------------------------------------------------------------------------------------------------------
// privileges and row-level security
// ---------------------------------------------------------------------------------------------------------------------
await test('every SECURITY DEFINER function except is_admin() is closed to anon and customers', async () => {
  const rows = await sql(`
    select p.oid::regprocedure::text as f,
           has_function_privilege('anon', p.oid, 'execute') as anon,
           has_function_privilege('authenticated', p.oid, 'execute') as auth
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype and p.proname <> 'is_admin'`);
  assert.ok(rows.length >= 8, 'expected the payment / order functions to exist');
  assert.deepEqual(rows.filter((r) => r.anon || r.auth).map((r) => r.f), []);
});

await test('the server role (Netlify functions) can read and write every table', async () => {
  const rows = await sql(`
    select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and not has_table_privilege('service_role', c.oid, 'select, insert, update, delete')`);
  assert.deepEqual(rows.map((r) => r.t), []);
});

await test('server-only tables are invisible to anon and customers', async () => {
  await checkout(C1, [{ v: V1, q: 1 }]); // creates a stock_reservations row
  for (const t of ['webhook_events', 'stock_reservations', 'rate_limits', 'enquiry_uploads', 'coupons', 'subscribers',
    'newsletter_campaigns', 'enquiries', 'inventory_movements', 'payments']) {
    if (t !== 'payments') assert.equal(await visible('anon', t), 0, `${t} readable by anon`);
    if (!['payments'].includes(t)) assert.equal(await visible({ user: C2 }, t), 0, `${t} readable by a customer`);
  }
});

await test('customers see only their own orders, items and payments', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  const b = await checkout(C2, [{ v: V1, q: 1 }]);
  const mine = await as({ user: C1 }, () => sql(`select id from public.orders`));
  assert.deepEqual(mine.map((r) => r.id), [a]);
  const items1 = await as({ user: C1 }, () => sql(`select order_id from public.order_items`));
  assert.ok(items1.length === 1 && items1[0].order_id === a);
  const pays1 = await as({ user: C1 }, () => sql(`select order_id from public.payments`));
  assert.deepEqual(pays1.map((r) => r.order_id), [a]);
  assert.equal((await as({ user: C2 }, () => sql(`select id from public.orders where id = $1`, [a]))).length, 0);
  void b;
});

await test('customers cannot create orders, items or payments, or call payment functions', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await rejects(() => as({ user: C1 }, () => sql(`insert into public.orders (user_id, subtotal, shipping, total, shipping_address) values ($1, 1, 0, 1, '{}')`, [C1])), /permission denied|row-level security/);
  await rejects(() => as({ user: C1 }, () => sql(`insert into public.order_items (order_id, product_name, size, color, unit_price, quantity) values ($1, 'x', 'M', 'B', 1, 1)`, [a])), /permission denied|row-level security/);
  await rejects(() => as({ user: C1 }, () => sql(`insert into public.payments (order_id, razorpay_order_id, amount_paise) values ($1, 'x', 100)`, [a])), /permission denied|row-level security/);
  await rejects(() => as({ user: C1 }, () => sql(`select public.mark_payment_paid('rzp_${a}', 'p', 50000)`)), /permission denied/);
  await rejects(() => as({ user: C1 }, () => sql(`select public.create_online_order('{}'::jsonb)`)), /permission denied/);
  await rejects(() => as({ user: C1 }, () => sql(`select public.apply_order_stock($1, false, 'x')`, [a])), /permission denied/);
  await rejects(() => as({ user: C1 }, () => sql(`update public.orders set total = 1 where id = $1`, [a])), /permission denied/);
  await as({ user: C1 }, () => sql(`update public.orders set status = 'paid' where id = $1`, [a])); // allowed column, but RLS: admin only
  assert.equal((await order(a)).status, 'pending_payment');
});

await test('admins can change order status, courier and notes, but not the money columns', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await as({ user: ADMIN }, () => sql(`update public.orders set courier = 'DTDC', tracking_number = 'T1', admin_note = 'ok' where id = $1`, [a]));
  assert.equal((await order(a)).courier, 'DTDC');
  for (const col of ['total', 'subtotal', 'shipping', 'discount_total', 'invoice_number', 'stock_deducted', 'user_id']) {
    const val = col === 'invoice_number' ? `'X'` : col === 'stock_deducted' ? 'true' : col === 'user_id' ? `'${C2}'` : '1';
    await rejects(() => as({ user: ADMIN }, () => sql(`update public.orders set ${col} = ${val} where id = $1`, [a])), /permission denied/);
  }
});

await test('anon reads active products and approved reviews only', async () => {
  const prods = await as('anon', () => sql(`select slug from public.products where slug like 'test-%' order by slug`));
  assert.deepEqual(prods.map((r) => r.slug), ['test-mto', 'test-tee']);
  const revs = await as('anon', () => sql(`select text from public.reviews`));
  assert.deepEqual(revs.map((r) => r.text), ['shown']);
});

await test('customers cannot promote themselves; admins can change roles', async () => {
  await rejects(() => as({ user: C1 }, () => sql(`update public.profiles set role = 'admin' where id = $1`, [C1])), /Not allowed to change role/);
  await as({ user: ADMIN }, () => sql(`update public.profiles set role = 'admin' where id = $1`, [C2]));
  assert.equal((await one(`select role from public.profiles where id = $1`, [C2])).role, 'admin');
});

await test("README repair: an account with no profile row is backfilled, then the SQL-editor promotion makes it an admin", async () => {
  const U = '00000000-0000-4000-8000-0000000000f9';
  await sql(`insert into auth.users (id, email) values ($1, 'orphan@example.com')`, [U]);
  await sql(`delete from public.profiles where id = $1`, [U]);            // an account made before the signup trigger existed
  assert.equal((await sql(`select 1 from public.profiles where id = $1`, [U])).length, 0);
  // The exact statements from README "Can't sign in?" (run as the privileged SQL-editor role, where auth.uid() is null).
  await sql(`insert into public.profiles (id, email)
    select u.id, u.email from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)`);
  await sql(`update public.profiles set role = 'admin' where email = 'orphan@example.com'`);
  assert.equal((await one(`select role from public.profiles where id = $1`, [U])).role, 'admin');
  // Running the repair again changes nothing.
  await sql(`insert into public.profiles (id, email)
    select u.id, u.email from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)`);
  assert.equal((await one(`select count(*)::int as n from public.profiles where id = $1`, [U])).n, 1);
  // And that admin can now read its own profile the way the app does (what staff login waits for).
  const me = await as({ user: U }, () => one(`select role from public.profiles where id = $1`, [U]));
  assert.equal(me.role, 'admin');
});

await test('visitors cannot write enquiries or enquiry files directly; SVG is not accepted', async () => {
  await rejects(() => as('anon', () => sql(`insert into public.enquiries (type, name, phone) values ('contact', 'Spam', '9999999999')`)), /permission denied/);
  await rejects(() => as('anon', () => sql(`insert into storage.objects (bucket_id, name) values ('enquiry-uploads', 'incoming/x.pdf')`)), /row-level security/);
  const b = await one(`select allowed_mime_types from storage.buckets where id = 'enquiry-uploads'`);
  assert.ok(!b.allowed_mime_types.includes('image/svg+xml'));
  assert.ok(b.allowed_mime_types.includes('application/pdf'));
});

// ---------------------------------------------------------------------------------------------------------------------
// checkout: stock and coupon holds
// ---------------------------------------------------------------------------------------------------------------------
await test('checkout holds stock; a second customer cannot take the last piece', async () => {
  const a = await checkout(C1, [{ v: V2, q: 1 }]);
  assert.equal(await holds(a), 1);
  assert.equal(await stock(V2), 1, 'holding does not change stock');
  const before = (await one(`select count(*)::int as n from public.orders`)).n;
  await rejects(() => checkout(C2, [{ v: V2, q: 1 }]), /out_of_stock:0/);
  assert.equal((await one(`select count(*)::int as n from public.orders`)).n, before, 'a refused checkout leaves no order behind');
});

await test('a customer retrying checkout does not compete with their own earlier attempt', async () => {
  const a = await checkout(C1, [{ v: V2, q: 1 }]);
  const b = await checkout(C1, [{ v: V2, q: 1 }]);
  assert.equal(await holds(a), 0);
  assert.equal(await holds(b), 1);
  assert.ok(new Date((await order(a)).hold_expires_at) <= new Date(), 'earlier attempt no longer holds a coupon either');
});

await test('expired holds stop counting', async () => {
  await checkout(C1, [{ v: V2, q: 1 }]);
  await sql(`update public.stock_reservations set expires_at = now() - interval '1 minute'`);
  await checkout(C2, [{ v: V2, q: 1 }]);
});

await test('made-to-order items are never held and never run out', async () => {
  const a = await checkout(C1, [{ v: V3, q: 40 }]);
  assert.equal(await holds(a), 0);
});

await test('coupon with one use left: held by the first checkout, refused for the second', async () => {
  await checkout(C1, [{ v: V1, q: 1 }], 'ONE');
  await rejects(() => checkout(C2, [{ v: V1, q: 1 }], 'ONE'), /coupon_used_up/);
  await checkout(C2, [{ v: V1, q: 1 }], 'MANY');
});

await test('inactive, expired and unknown coupons are refused at checkout', async () => {
  for (const code of ['OFF', 'OLD', 'NOPE']) await rejects(() => checkout(C1, [{ v: V1, q: 1 }], code), /coupon_invalid/);
});

// ---------------------------------------------------------------------------------------------------------------------
// payment confirmation
// ---------------------------------------------------------------------------------------------------------------------
await test('payment: order paid once, stock taken once, invoice issued, coupon counted, hold released', async () => {
  const a = await checkout(C1, [{ v: V1, q: 2 }], 'ONE');
  assert.equal(await pay(a, 100000), 'paid');
  const o = await order(a);
  assert.equal(o.status, 'paid'); assert.equal(o.stock_deducted, true);
  assert.match(o.invoice_number, /^AUR\/\d{4}\/\d{5}$/);
  assert.equal(await stock(V1), 3);
  assert.equal(await holds(a), 0);
  assert.equal((await one(`select used_count from public.coupons where code = 'ONE'`)).used_count, 1);
  assert.equal((await one(`select status from public.payments where order_id = $1`, [a])).status, 'paid');
  assert.equal((await one(`select sold_count from public.products where id = $1`, [P1])).sold_count, 2);
  // the webhook and the browser both confirm: second call changes nothing
  assert.equal(await pay(a, 100000), 'already_paid');
  assert.equal(await stock(V1), 3);
  assert.equal((await one(`select used_count from public.coupons where code = 'ONE'`)).used_count, 1);
});

await test('payment history: method and paid time are recorded; three-argument calls still work', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await as('service', () => sql(`select public.mark_payment_paid($1, $2, $3, 'upi')`, [`rzp_${a}`, `pay_${a}`, 50000]));
  const p = await one(`select method, paid_at, status from public.payments where order_id = $1`, [a]);
  assert.equal(p.method, 'upi'); assert.ok(p.paid_at); assert.equal(p.status, 'paid');
  const b = await checkout(C2, [{ v: V1, q: 1 }]);
  assert.equal(await pay(b, 50000), 'paid'); // the helper uses the old 3-argument form
  assert.equal((await one(`select method from public.payments where order_id = $1`, [b])).method, null);
});

await test('failed attempts: the latest reason is kept, and a paid payment is never marked failed', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  const fail = (reason: string, method: string) => as('service', () => sql(`select public.mark_payment_failed($1, $2, $3)`, [`rzp_${a}`, reason, method]));
  await fail('Card declined by bank', 'card');
  await fail('UPI request expired', 'upi');
  let p = await one(`select status, failure_reason, method from public.payments where order_id = $1`, [a]);
  assert.equal(p.status, 'failed'); assert.equal(p.failure_reason, 'UPI request expired'); assert.equal(p.method, 'upi');
  assert.equal(await pay(a, 50000), 'paid', 'a retry after failures still succeeds');
  await fail('late failure event', 'card');
  p = await one(`select status, failure_reason from public.payments where order_id = $1`, [a]);
  assert.equal(p.status, 'paid'); assert.equal(p.failure_reason, null);
});

await test('customers read their own payment details (method, reason) and nobody else\'s', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await as('service', () => sql(`select public.mark_payment_failed($1, 'Card declined', 'card')`, [`rzp_${a}`]));
  // the same join the Payment history page makes (payments -> orders); row-level security applies to both tables
  const mine = await as({ user: C1 }, () => sql(`select p.method, p.failure_reason, o.order_number from public.payments p join public.orders o on o.id = p.order_id`));
  assert.equal(mine.length, 1); assert.equal(mine[0].failure_reason, 'Card declined'); assert.equal(mine[0].method, 'card'); assert.ok(mine[0].order_number);
  assert.equal((await as({ user: C2 }, () => sql(`select id from public.payments`))).length, 0);
});

await test('a payment for the wrong amount is refused', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await rejects(() => pay(a, 1), /amount mismatch/);
});

await test('expiring an unpaid order releases its hold and issues no invoice', async () => {
  const a = await checkout(C1, [{ v: V2, q: 1 }]);
  await expire(a);
  const o = await order(a);
  assert.equal(o.status, 'expired'); assert.equal(o.invoice_number, null);
  assert.equal(await holds(a), 0);
  await checkout(C2, [{ v: V2, q: 1 }]); // the piece is free again
});

await test('a payment that arrives after the order expired reinstates the order', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await expire(a);
  assert.equal(await pay(a, 50000), 'paid');
  const o = await order(a);
  assert.equal(o.status, 'paid'); assert.ok(o.invoice_number);
  assert.match(o.admin_note, /reinstated/);
  assert.equal(await stock(V1), 4);
});

await test('late payment when the stock has gone meanwhile: order stands, admin note explains the shortfall', async () => {
  const a = await checkout(C1, [{ v: V2, q: 1 }]);
  await expire(a);
  await sql(`update public.product_variants set stock = 0 where id = $1`, [V2]);
  assert.equal(await pay(a, 50000), 'paid');
  assert.equal(await stock(V2), 0);
  assert.match((await order(a)).admin_note, /\[stock\].*only 0 in stock/);
});

await test('a payment for a cancelled order is recorded and flagged, not fulfilled', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await as({ user: ADMIN }, () => sql(`update public.orders set status = 'cancelled' where id = $1`, [a]));
  assert.equal(await pay(a, 50000), 'review');
  const o = await order(a);
  assert.equal(o.status, 'cancelled'); assert.match(o.admin_note, /\[payment\]/);
  assert.equal(await stock(V1), 5);
  assert.equal((await one(`select status from public.payments where order_id = $1`, [a])).status, 'paid');
  assert.equal(await pay(a, 50000), 'already_paid', 'the sales alert goes out once');
});

await test('coupon limit passed by a late payment: discount honoured and the admin is told', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }], 'ONE');
  await sql(`update public.orders set hold_expires_at = now() - interval '1 minute' where id = $1`, [a]); // customer A wandered off
  const b = await checkout(C2, [{ v: V1, q: 1 }], 'ONE');                                                 // so B could use it
  assert.equal(await pay(b, 50000), 'paid');
  assert.equal(await pay(a, 50000), 'paid');                                                              // then A paid after all
  assert.equal((await one(`select used_count from public.coupons where code = 'ONE'`)).used_count, 2);
  assert.match((await order(a)).admin_note, /\[coupon\] ONE had already been used 1 of 1/);
  assert.equal((await order(b)).admin_note, null);
});

await test('cancel, reinstate and refund move exactly the stock the order took', async () => {
  const a = await checkout(C1, [{ v: V1, q: 2 }]);
  await pay(a, 100000);
  assert.equal(await stock(V1), 3);
  const setStatus = (s: string) => as({ user: ADMIN }, () => sql(`update public.orders set status = '${s}' where id = $1`, [a]));
  await setStatus('cancelled'); assert.equal(await stock(V1), 5);
  await setStatus('processing'); assert.equal(await stock(V1), 3);
  await setStatus('shipped'); assert.equal(await stock(V1), 3);
  await setStatus('refunded'); assert.equal(await stock(V1), 5);
  const net = await one(`select coalesce(sum(delta), 0)::int as n from public.inventory_movements where order_id = $1`, [a]);
  assert.equal(net.n, 0);
});

await test('refunding a short online order gives back only what was actually taken', async () => {
  const a = await checkout(C1, [{ v: V2, q: 1 }]);
  await expire(a);
  await sql(`update public.product_variants set stock = 0 where id = $1`, [V2]);
  await pay(a, 50000);
  await as({ user: ADMIN }, () => sql(`update public.orders set status = 'refunded' where id = $1`, [a]));
  assert.equal(await stock(V2), 0, 'no phantom stock');
});

// ---------------------------------------------------------------------------------------------------------------------
// manual orders and invoices
// ---------------------------------------------------------------------------------------------------------------------
await test('manual order awaiting payment takes no stock and gets no invoice', async () => {
  const m = await manual('pending_payment', [{ v: V1, q: 2 }]);
  const o = await order(m);
  assert.equal(o.status, 'pending_payment'); assert.equal(o.invoice_number, null); assert.equal(o.stock_deducted, false);
  assert.equal(await stock(V1), 5);
});

await test('manual order marked paid in Admin -> Orders takes stock and gets an invoice; cancel puts it back', async () => {
  const m = await manual('pending_payment', [{ v: V1, q: 2 }]);
  await as({ user: ADMIN }, () => sql(`update public.orders set status = 'paid' where id = $1`, [m]));
  const o = await order(m);
  assert.ok(o.invoice_number); assert.equal(o.stock_deducted, true);
  assert.equal(await stock(V1), 3);
  await as({ user: ADMIN }, () => sql(`update public.orders set status = 'cancelled' where id = $1`, [m]));
  assert.equal(await stock(V1), 5);
});

await test('manual order created as paid takes stock at once; when stock is short nothing is saved', async () => {
  const m = await manual('paid', [{ v: V1, q: 2 }]);
  assert.ok((await order(m)).invoice_number);
  assert.equal(await stock(V1), 3);
  const before = (await one(`select count(*)::int as n from public.orders`)).n;
  const seqBefore = (await one(`select last_value::int as n from public.invoice_seq`)).n;
  await rejects(() => manual('paid', [{ v: V2, q: 5 }]), /out_of_stock:1/);
  assert.equal((await one(`select count(*)::int as n from public.orders`)).n, before);
  assert.equal((await one(`select last_value::int as n from public.invoice_seq`)).n, seqBefore, 'no invoice number used up');
});

await test('marking a manual order paid with too little stock is refused', async () => {
  const m = await manual('pending_payment', [{ v: V2, q: 3 }]);
  await rejects(() => as({ user: ADMIN }, () => sql(`update public.orders set status = 'paid' where id = $1`, [m])), /out_of_stock:1/);
});

await test('invoice numbers are unique and follow the AUR/<FY>/<n> format', async () => {
  const a = await checkout(C1, [{ v: V1, q: 1 }]); await pay(a, 50000);
  const b = await checkout(C2, [{ v: V1, q: 1 }]); await pay(b, 50000);
  const [x, y] = [(await order(a)).invoice_number, (await order(b)).invoice_number];
  assert.match(x, /^AUR\/\d{4}\/\d{5}$/); assert.notEqual(x, y);
});

// ---------------------------------------------------------------------------------------------------------------------
// rate limits and housekeeping
// ---------------------------------------------------------------------------------------------------------------------
await test('hit_rate_limit allows N calls per window, then refuses', async () => {
  const hit = () => as('service', () => one(`select public.hit_rate_limit('test:ip', 3, 3600) as ok`)).then((r) => r.ok as boolean);
  assert.deepEqual([await hit(), await hit(), await hit(), await hit()], [true, true, true, false]);
});

await test('purge_housekeeping removes old rate-limit rows and leftover holds', async () => {
  await sql(`insert into public.rate_limits (key, window_start, hits) values ('old', now() - interval '2 days', 9)`);
  const a = await checkout(C1, [{ v: V1, q: 1 }]);
  await sql(`update public.stock_reservations set expires_at = now() - interval '2 days' where order_id = $1`, [a]);
  const r = await as('service', () => one(`select public.purge_housekeeping() as r`));
  assert.ok(r.r.rate_limits >= 1); assert.ok(r.r.stock_reservations >= 1);
  assert.equal((await one(`select count(*)::int as n from public.rate_limits where key = 'old'`)).n, 0);
});

const TEST_PRODUCTS_SQL = readFileSync('supabase/samples/test_products.sql', 'utf8');
// The fixtures above also use "test-" slugs, so the checks below leave those three out.
const DEMO = `slug like 'test-%' and slug not in ('test-tee', 'test-mto', 'test-hidden')`;
await test('test-product data: 14 products with categories and 171 variants, safe to run twice, and the odd cases are there', async () => {
  await db.exec(TEST_PRODUCTS_SQL);
  const count = async () => (await one(`select (select count(*)::int from public.products where ${DEMO}) as p,
    (select count(*)::int from public.product_variants v join public.products p on p.id = v.product_id where p.slug like 'test-%' and p.slug not in ('test-tee', 'test-mto', 'test-hidden')) as v`));
  assert.deepEqual(await count(), { p: 14, v: 171 });
  await db.exec(TEST_PRODUCTS_SQL);                                                   // a second run must change nothing
  assert.deepEqual(await count(), { p: 14, v: 171 });
  assert.equal((await one(`select count(*)::int as n from public.products where ${DEMO} and category_id is null`)).n, 0);
  assert.equal((await as('anon', () => one(`select count(*)::int as n from public.products where ${DEMO}`))).n, 13);  // the hidden one stays hidden
  const odd = await one(`select
    (select count(*)::int from public.product_variants where sku = 'TEST-HOOD-XL-BLACK' and stock = 0) as one_size_out,
    (select count(*)::int from public.product_variants v join public.products p on p.id = v.product_id where p.slug = 'test-sold-out-vest' and v.stock > 0) as sold_out_in_stock,
    (select min_order_qty from public.products where slug = 'test-custom-team-jersey') as mto_min,
    (select made_to_order from public.products where slug = 'test-custom-team-jersey') as mto,
    (select count(*)::int from public.product_variants where sku in ('TEST-RNT-XXL-RED', 'TEST-PQP-S-MAROON') and stock = 3) as low_stock`);
  assert.deepEqual(odd, { one_size_out: 1, sold_out_in_stock: 0, mto_min: 30, mto: true, low_stock: 2 });
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
