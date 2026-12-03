// Development only: a tiny stand-in for the Supabase REST and auth APIs, with sample catalogue and order data,
// so the storefront can be designed and screenshotted without a Supabase project.
//
//   npm run dev:mock        -> mock API on http://localhost:54321 and the site on http://localhost:5173
//
// To sign in as the sample customer, paste this in the browser console on the site, then reload:
//   fetch('http://localhost:54321/mock/session').then(r => r.json()).then(s => localStorage.setItem('sb-localhost-auth-token', JSON.stringify(s)))
// Netlify functions (checkout, enquiries) are not mocked. Nothing here is used by the real site.
import http from 'node:http';
import { spawn } from 'node:child_process';

const PORT = 54321;
const USER_ID = '00000000-0000-4000-8000-0000000000c1';
const now = Date.now();
const iso = (daysAgo) => new Date(now - daysAgo * 86_400_000).toISOString();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---------------------------------------------------------------------------------------------------------------------
// sample data (placeholder names and prices, never shown on the live site)
// ---------------------------------------------------------------------------------------------------------------------
const categories = [
  ['round-neck', 'Round Neck Tees', 'upper'], ['comfort-tees', 'Comfort Tees', 'upper'], ['oversize', 'Oversize Tees', 'upper'],
  ['polos', 'Polo T-Shirts', 'upper'], ['tank-tops', 'Tank Tops', 'upper'], ['stringers', 'Stringers', 'upper'], ['hoodies', 'Hoodies', 'upper'],
  ['shorts', 'Shorts', 'lower'], ['hybrid-shorts', 'Hybrid Shorts', 'lower'], ['gym-shorts', 'Gym Shorts', 'lower'], ['tracks', 'Track Pants', 'lower'],
].map(([slug, name, body_part], i) => ({ id: id(100 + i), slug, name, sort_order: i, body_part, image_url: null, is_active: true, created_at: iso(200) }));
const cat = (slug) => categories.find((c) => c.slug === slug);

const P = [
  ['classic-comfort-tee', 'Classic Comfort Tee', 'comfort-tees', 'Cotton', 180, 499, 699, ['Black', 'White', 'Red'], { featured: true, discount: 10 }],
  ['dryfit-active-tee', 'Dry-fit Active Tee', 'round-neck', 'Dry-fit', 160, 549, 749, ['Navy', 'Black', 'Grey'], { featured: true, tiers: [{ min_qty: 30, percent: 12 }] }],
  ['oversize-street-tee', 'Oversize Street Tee', 'oversize', 'Cotton', 220, 699, 899, ['Black', 'Olive', 'White'], { featured: true, isNew: true }],
  ['pique-polo', 'Premium Pique Polo', 'polos', 'Cotton Pique', 220, 799, 999, ['White', 'Navy', 'Maroon'], {}],
  ['muscle-tank-top', 'Muscle Tank Top', 'tank-tops', 'Cotton', 180, 399, 549, ['Black', 'Grey'], { isNew: true }],
  ['gym-stringer', 'Gym Stringer', 'stringers', 'Cotton', 160, 449, null, ['Black', 'Red'], {}],
  ['fleece-hoodie', 'Fleece Hoodie', 'hoodies', 'Cotton Fleece', 320, 1299, 1599, ['Black', 'Grey', 'Navy'], { featured: true }],
  ['hybrid-shorts', 'Hybrid Training Shorts', 'hybrid-shorts', 'Polyester', 150, 649, 799, ['Black', 'Navy'], { discount: 15 }],
  ['gym-shorts', 'Everyday Gym Shorts', 'gym-shorts', 'Dry-fit', 140, 499, null, ['Black', 'Grey', 'Red'], {}],
  ['track-pants', 'Tapered Track Pants', 'tracks', 'Polyester', 240, 999, 1199, ['Black', 'Navy'], { mto: true }],
];
let vid = 1000;
const products = P.map(([slug, name, c, fabric, gsm, price, mrp, colors, o], i) => {
  const pid = id(200 + i);
  const product_variants = colors.flatMap((color) => ['S', 'M', 'L', 'XL'].map((size, k) => ({
    id: id(vid++), product_id: pid, size, color, sku: null, price_override: null, stock: o.mto ? 0 : (i + k) % 5 === 0 ? 0 : 6 + k,
  })));
  const category = cat(c);
  return {
    id: pid, slug, name, description: `${fabric} ${gsm} GSM. Sample listing for local development.`, category_id: category.id,
    fabric, gsm, sleeve: c.includes('tank') || c.includes('stringer') ? 'Sleeveless' : 'Half sleeve', price, mrp,
    weight_grams: 250, min_order_qty: 1, made_to_order: !!o.mto, image_urls: [], is_active: true, is_featured: !!o.featured,
    categories: { name: category.name, slug: category.slug, body_part: category.body_part },
    long_description: `A sample ${name.toLowerCase()} used to preview the product page while developing.`,
    highlights: [`${gsm} GSM ${fabric.toLowerCase()}`, 'Pre-shrunk, colour-fast', 'Made in Tiruppur'], details: { Fabric: fabric, GSM: String(gsm), Fit: 'Regular' },
    how_to_use: null, care_instructions: null, discount_percent: o.discount ?? 0, bulk_tiers: o.tiers ?? [], offers: o.tiers ? ['Bulk: 12% off from 30 pcs'] : [],
    new_arrival: !!o.isNew, created_at: iso(o.isNew ? 3 : 60 + i), updated_at: iso(1), sold_count: 40 - i * 3, spin_images: [], model_url: null,
    meta_title: null, meta_description: null, product_variants,
  };
});

const reviews = [
  ['Arun K.', 'Ordered 60 team tees for our cricket club. Print quality and fit were spot on, and delivery came a day early.', 5],
  ['Priya S.', 'The comfort tee is genuinely soft and the colour has not faded after many washes.', 5],
  ['Rahul M.', 'Bulk order for our startup event. Quick quotation on WhatsApp and the embroidery looked premium.', 4],
  ['Divya R.', 'Hybrid shorts are perfect for training. Good stitching and true to size.', 5],
  ['Karthik V.', 'Smooth payment by UPI and I could track the order the whole way.', 4],
].map(([customer_name, text, rating], i) => ({ id: id(300 + i), customer_name, text, title: null, rating, photo_url: null, video_url: null, is_approved: true, sort_order: i, product_id: null, created_at: iso(10 + i) }));

const addr = { name: 'Sample Customer', phone: '9000000001', line1: '12 Kumaran Road', line2: '', city: 'Tiruppur', state: 'Tamil Nadu', pincode: '641601' };
const item = (n, p, qty, color, size) => ({ id: id(500 + n), product_name: p.name, size, color, unit_price: p.price, quantity: qty, image_url: null });
const orders = [
  { n: 1042, st: 'delivered', d: 21, items: [item(1, products[0], 2, 'Black', 'M'), item(2, products[7], 1, 'Navy', 'L')], pay: 'paid', method: 'upi', courier: 'DTDC', track: 'D1234567' },
  { n: 1057, st: 'shipped', d: 4, items: [item(3, products[6], 1, 'Grey', 'L')], pay: 'paid', method: 'card', courier: 'Delhivery', track: 'DL998877' },
  { n: 1063, st: 'paid', d: 1, items: [item(4, products[2], 3, 'Olive', 'XL')], pay: 'paid', method: 'netbanking' },
  { n: 1066, st: 'expired', d: 2, items: [item(5, products[3], 1, 'White', 'M')], pay: 'failed', method: null, failure: 'Payment was cancelled by the customer' },
].map((o, i) => {
  const subtotal = o.items.reduce((s, x) => s + x.unit_price * x.quantity, 0); const shipping = 50; const total = subtotal + shipping;
  return {
    id: id(400 + i), order_number: `AUR-${o.n}`, user_id: USER_ID, status: o.st, subtotal, shipping, total, discount_total: 0, coupon_code: null,
    invoice_number: ['paid', 'shipped', 'delivered'].includes(o.st) ? `AUR/2627/${String(40 + i).padStart(5, '0')}` : null, source: 'online', payment_method: 'razorpay',
    shipping_address: addr, contact_email: 'customer@example.com', contact_phone: addr.phone, courier: o.courier ?? null, tracking_number: o.track ?? null,
    admin_note: null, created_at: iso(o.d), updated_at: iso(o.d),
    order_items: o.items,
    get pay() { return this.payments; },   // the Orders page selects payments under the alias "pay"
    payments: [{ id: id(600 + i), order_id: id(400 + i), status: o.pay, razorpay_order_id: `order_Mock${o.n}`, razorpay_payment_id: o.pay === 'paid' ? `pay_Mock${o.n}` : null, amount_paise: total * 100, currency: 'INR', method: o.method, failure_reason: o.failure ?? null, paid_at: o.pay === 'paid' ? iso(o.d) : null, created_at: iso(o.d) }],
  };
});


// ---- extra sample data for the admin screens ----
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const OTHER = '00000000-0000-4000-8000-0000000000d1';
const generated = Array.from({ length: 24 }, (_, i) => {
  const p = products[Math.floor(rnd() * products.length)]; const qty = 1 + Math.floor(rnd() * 3); const days = 1 + Math.floor(rnd() * 29);
  const st = ['paid', 'processing', 'shipped', 'delivered', 'delivered', 'cancelled', 'pending_payment'][Math.floor(rnd() * 7)];
  const coupon = rnd() > 0.7 ? 'WELCOME10' : null; const sub = p.price * qty; const off = coupon ? Math.round(sub * 0.1) : 0; const total = sub - off + 50;
  const names = ['Arun K.', 'Priya S.', 'Rahul M.', 'Divya R.', 'Karthik V.', 'Meena L.', 'Suresh P.'];
  const nm = names[i % names.length];
  return { id: id(700 + i), order_number: 'AUR-' + (1070 + i), user_id: OTHER, status: st, subtotal: sub, shipping: 50, total, discount_total: off, coupon_code: coupon, invoice_number: null, source: i % 9 === 0 ? 'manual' : 'online', payment_method: i % 9 === 0 ? 'cash' : 'razorpay', shipping_address: { ...addr, name: nm }, contact_email: 'buyer' + i + '@example.com', contact_phone: '9000000' + String(100 + i), courier: null, tracking_number: null, admin_note: null, created_at: iso(days), updated_at: iso(days),
    order_items: [{ id: id(900 + i), product_name: p.name, size: 'M', color: 'Black', unit_price: p.price, quantity: qty, image_url: null }], payments: [] };
});
orders.push(...generated);
const lowStock = products.flatMap((p) => p.product_variants.filter((v) => v.stock < 5 && !p.made_to_order).map((v) => ({ ...v, products: { name: p.name, made_to_order: p.made_to_order, is_active: true } })));
const enquiries = [
  ['custom', 'Karthik Raja', '9876500011', 'karthik@startup.in', 'Raja Cycles', 60, 'new', 'Need 60 polo tees with embroidered logo on the chest. Navy and white.'],
  ['bulk', 'Anita Menon', '9876500012', 'anita@school.edu', 'Lakeview School', 320, 'contacted', 'Annual day team tees for 320 students, sizes to follow.'],
  ['contact', 'Vijay S', '9876500013', null, null, null, 'new', 'Do you deliver to Bengaluru in 3 days?'],
  ['custom', 'Farah Khan', '9876500014', 'farah@gymhub.in', 'GymHub', 45, 'quoted', 'Dry-fit tank tops with printed logo, minimum 45 pcs.'],
  ['bulk', 'Sundar Rajan', '9876500015', 'sundar@textiles.in', 'Rajan Textiles', 1200, 'won', 'Uniforms for the factory floor.'],
  ['custom', 'Neha Gupta', '9876500016', null, null, 30, 'lost', 'Printed oversize tees, budget too low for 30 pcs.'],
].map(([type, name, phone, email, company, quantity, status, message], i) => ({ id: id(1200 + i), type, status, name, phone, email, company, quantity, details: { product: 'Polo T-shirt', fabric: 'Cotton' }, message, file_paths: [], admin_note: null, created_at: iso(i * 2 + 0.3) }));
const coupons = [
  { id: id(1300), code: 'WELCOME10', kind: 'percent', value: 10, min_order: 500, max_uses: 100, used_count: 34, expires_at: null, is_active: true, created_at: iso(60) },
  { id: id(1301), code: 'FLAT100', kind: 'flat', value: 100, min_order: 999, max_uses: null, used_count: 12, expires_at: iso(-30), is_active: true, created_at: iso(40) },
  { id: id(1302), code: 'DIWALI25', kind: 'percent', value: 25, min_order: 0, max_uses: 50, used_count: 50, expires_at: iso(10), is_active: false, created_at: iso(90) },
];
const subscribers = Array.from({ length: 9 }, (_, i) => ({ id: id(1400 + i), email: 'reader' + i + '@example.com', source: i % 2 ? 'footer' : 'checkout', is_subscribed: i % 4 !== 3, created_at: iso(i * 3 + 1), unsubscribed_at: i % 4 === 3 ? iso(i) : null }));
const campaigns = [
  { id: id(1500), subject: 'New arrivals: polos, perfected', body: 'Hello', sent_count: 148, recipient_count: 150, status: 'sent', created_at: iso(12) },
  { id: id(1501), subject: 'Bulk order season is here', body: 'Hello', sent_count: 96, recipient_count: 140, status: 'partial', created_at: iso(40) },
];
const staff = [
  { id: USER_ID, email: 'customer@example.com', full_name: 'Sample Customer', phone: '9000000001', role: process.env.MOCK_ROLE === 'admin' ? 'admin' : 'customer', created_at: iso(30) },
  { id: OTHER, email: 'manager@aureson.in', full_name: 'Store Manager', phone: '9000000002', role: 'admin', created_at: iso(80) },
  { id: id(1600), email: 'buyer@example.com', full_name: 'Regular Buyer', phone: null, role: 'customer', created_at: iso(5) },
];

const tables = {
  categories, products, reviews, orders: process.env.MOCK_ROLE === 'admin' ? orders : orders.filter((o) => o.user_id === USER_ID),
  payments: orders.flatMap((o) => o.payments.map((p) => ({ ...p, orders: { order_number: o.order_number, status: o.status, total: o.total, created_at: o.created_at } }))),
  site_settings: [
    { key: 'shipping', value: { tn_per_kg: 50, india_per_slab: 100, india_slab_qty: 3 } },
    { key: 'announcement', value: { text: 'Bulk orders from just 30 pcs · Delivery across India · Custom printing & embroidery', enabled: true } },
  ],
  site_content: [], banners: [], site_videos: [], wishlists: [],
  // MOCK_ROLE=admin npm run dev:mock  to preview the admin pages as the sample user
  profiles: process.env.MOCK_PROFILE === 'missing' ? [] : staff, enquiries, coupons, subscribers, newsletter_campaigns: campaigns, product_variants: lowStock,
};

// ---------------------------------------------------------------------------------------------------------------------
// a very small subset of PostgREST: eq / in / is filters, order, limit, single / maybeSingle, count
// ---------------------------------------------------------------------------------------------------------------------
function applyFilters(rows, params) {
  const get = (r, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), r);
  const num = (x) => (x !== null && x !== '' && !Number.isNaN(Number(x)) ? Number(x) : x);
  let out = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue;
    const [op, ...rest] = v.split('.'); const val = rest.join('.');
    const cell = (r) => { const x = get(r, k); return x === undefined ? null : x; };
    if (op === 'eq') out = out.filter((r) => String(cell(r)) === val);
    else if (op === 'neq') out = out.filter((r) => String(cell(r)) !== val);
    else if (op === 'in') { const set = val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, '')); out = out.filter((r) => set.includes(String(cell(r)))); }
    else if (op === 'is') out = out.filter((r) => String(cell(r) ?? 'null') === val);
    else if (op === 'lt') out = out.filter((r) => num(cell(r)) < num(val));
    else if (op === 'lte') out = out.filter((r) => num(cell(r)) <= num(val));
    else if (op === 'gt') out = out.filter((r) => num(cell(r)) > num(val));
    else if (op === 'gte') out = out.filter((r) => num(cell(r)) >= num(val));
  }
  const order = params.get('order');
  if (order) {
    const [col, dir] = order.split(',')[0].split('.');
    out = [...out].sort((x, y) => (get(x, col) > get(y, col) ? 1 : get(x, col) < get(y, col) ? -1 : 0) * (dir === 'desc' ? -1 : 1));
  }
  const limit = Number(params.get('limit')); if (limit) out = out.slice(0, limit);
  return out;
}
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const fakeJwt = () => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER_ID, email: 'customer@example.com', role: 'authenticated', exp: Math.floor(now / 1000) + 86_400 * 30 })}.mock`;
const user = { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'customer@example.com', email_confirmed_at: iso(30), app_metadata: { provider: 'email' }, user_metadata: { full_name: 'Sample Customer' }, created_at: iso(30) };
const session = () => ({ access_token: fakeJwt(), token_type: 'bearer', expires_in: 86_400 * 30, expires_at: Math.floor(now / 1000) + 86_400 * 30, refresh_token: 'mock-refresh', user });

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,HEAD,OPTIONS', 'Access-Control-Expose-Headers': 'Content-Range' };
const send = (res, status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...cors, ...headers }); res.end(body === undefined ? '' : JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'OPTIONS') return send(res, 204);
  if (url.pathname === '/mock/session') return send(res, 200, session());
  if (url.pathname.startsWith('/auth/v1/')) {
    if (url.pathname.endsWith('/user')) return send(res, 200, user);
    if (url.pathname.endsWith('/token')) return send(res, 200, session());
    if (url.pathname.endsWith('/logout')) return send(res, 204);
    return send(res, 200, {});
  }
  const m = /^\/rest\/v1\/([a-z_]+)$/.exec(url.pathname);
  if (!m) return send(res, 404, { message: 'not mocked' });
  const rows = tables[m[1]];
  if (!rows) return send(res, 404, { code: '42P01', message: `relation "${m[1]}" is not mocked` });
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, req.method === 'POST' ? 201 : 204, req.method === 'POST' ? [] : undefined);
  const out = applyFilters(rows, url.searchParams);
  const range = { 'Content-Range': `0-${Math.max(out.length - 1, 0)}/${out.length}` };
  if (req.method === 'HEAD') return send(res, 200, undefined, range);
  if ((req.headers.accept || '').includes('vnd.pgrst.object')) {
    return out.length ? send(res, 200, out[0], range) : send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: 'The result contains 0 rows' });
  }
  return send(res, 200, out, range);
}).listen(PORT, () => {
  console.log(`mock Supabase on http://localhost:${PORT}  (sample session: GET /mock/session, see the comment at the top)`);
  if (process.argv.includes('--no-vite')) return;
  const env = { ...process.env, VITE_SUPABASE_URL: `http://localhost:${PORT}`, VITE_SUPABASE_ANON_KEY: 'mock-anon-key' };
  spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'inherit', env, shell: process.platform === 'win32' });
});
