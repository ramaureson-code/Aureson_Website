// Netlify function tests that need no network: request validation, auth gates, signatures, error handling.
// Each case is answered before any database or Razorpay call is made. Run with: npm run test:functions
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { HandlerEvent, HandlerResponse } from '@netlify/functions';

// Dummy configuration: createClient() makes no network call until a query runs, and none of these cases reach one.
Object.assign(process.env, {
  SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
  RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: 'test-key-secret', RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret',
  NEWSLETTER_SECRET: 'test-newsletter-secret', SITE_URL: 'https://example.test',
});

const lib = await import('../netlify/functions/_lib');
const rzp = await import('../netlify/functions/_razorpay');
const fn = async (name: string) => (await import(`../netlify/functions/${name}`)).handler as (e: HandlerEvent, c: unknown) => Promise<HandlerResponse>;

const ev = (o: Partial<HandlerEvent> & { json?: unknown } = {}): HandlerEvent => ({
  rawUrl: 'https://example.test/', rawQuery: '', path: '/', httpMethod: 'POST', headers: {}, multiValueHeaders: {},
  queryStringParameters: null, multiValueQueryStringParameters: null, isBase64Encoded: false,
  body: o.json !== undefined ? JSON.stringify(o.json) : null, ...o,
});
const call = async (name: string, e: HandlerEvent) => { const r = await (await fn(name))(e, {}); return { ...r, data: r.body ? JSON.parse(r.body.startsWith('{') ? r.body : '{}') : {} }; };

let n = 0;
const t = async (name: string, f: () => Promise<void> | void) => { await f(); n++; console.log('ok -', name); };

// ---- helpers ----
await t('normalizePhone keeps digits and a leading +', () => {
  assert.equal(lib.normalizePhone('98765 43210'), '9876543210');
  assert.equal(lib.normalizePhone('+91 98765-43210'), '+919876543210');
  assert.ok(lib.isPhone('+919876543210')); assert.ok(!lib.isPhone('12345'));
});
await t('isUuid accepts only real UUIDs', () => {
  assert.ok(lib.isUuid('00000000-0000-4000-8000-000000000001'));
  assert.ok(!lib.isUuid('------------------------------------')); assert.ok(!lib.isUuid("1' or '1'='1"));
});
await t('readJson: bad JSON and non-objects are 400, base64 bodies are decoded', () => {
  assert.throws(() => lib.readJson(ev({ body: '{oops' })), (e: any) => e.status === 400);
  assert.throws(() => lib.readJson(ev({ body: '[1,2]' })), (e: any) => e.status === 400);
  assert.deepEqual(lib.readJson(ev({ body: Buffer.from('{"a":1}').toString('base64'), isBase64Encoded: true })), { a: 1 });
  assert.throws(() => lib.readJson(ev({ body: 'x'.repeat(100_001) })), (e: any) => e.status === 413);
});
await t('endpoint: 405 with Allow header, HttpError keeps its status, other errors become a generic 500', async () => {
  const h = lib.endpoint({ name: 't', methods: ['POST'], failMessage: 'Generic.', errorExtra: { valid: false } }, async (e) => {
    if (e.path === '/known') throw new lib.HttpError(409, 'Known problem.');
    throw new Error('secret internal detail');
  });
  const quiet = console.error; console.error = () => {};
  try {
    const a = (await h(ev({ httpMethod: 'GET' }), {} as any))!; assert.equal(a.statusCode, 405); assert.equal(a.headers!.Allow, 'POST');
    const b = (await h(ev({ path: '/known' }), {} as any))!; assert.equal(b.statusCode, 409); assert.deepEqual(JSON.parse(b.body!), { valid: false, error: 'Known problem.' });
    const c = (await h(ev(), {} as any))!; assert.equal(c.statusCode, 500); assert.ok(!c.body!.includes('secret')); assert.match(c.body!, /Generic/);
  } finally { console.error = quiet; }
});
await t('Razorpay signatures: checkout and webhook', () => {
  const sig = crypto.createHmac('sha256', 'test-key-secret').update('order_1|pay_1').digest('hex');
  assert.ok(rzp.checkoutSignatureValid('order_1', 'pay_1', sig));
  assert.ok(!rzp.checkoutSignatureValid('order_1', 'pay_2', sig));
  const body = '{"event":"payment.captured"}';
  const wsig = crypto.createHmac('sha256', 'test-webhook-secret').update(body).digest('hex');
  assert.ok(rzp.webhookSignatureValid(body, wsig));
  assert.ok(!rzp.webhookSignatureValid(body + ' ', wsig)); assert.ok(!rzp.webhookSignatureValid(body, ''));
});

await t('cleanMethod keeps Razorpay method names and drops anything else', () => {
  assert.equal(rzp.cleanMethod('upi'), 'upi'); assert.equal(rzp.cleanMethod('cardless_emi'), 'cardless_emi');
  assert.equal(rzp.cleanMethod('<script>'), null); assert.equal(rzp.cleanMethod(undefined), null); assert.equal(rzp.cleanMethod('x'), null);
});

// ---- endpoints ----
await t('razorpay-webhook: wrong or missing signature is 400', async () => {
  const r = await call('razorpay-webhook', ev({ body: '{"event":"payment.captured"}', headers: { 'x-razorpay-signature': 'deadbeef' } }));
  assert.equal(r.statusCode, 400); assert.equal(r.data.error, 'Invalid signature');
  assert.equal((await call('razorpay-webhook', ev({ body: '{}' }))).statusCode, 400);
});
await t('payment endpoints need a signed-in customer', async () => {
  assert.equal((await call('create-razorpay-order', ev({ json: {} }))).statusCode, 401);
  assert.equal((await call('verify-payment', ev({ json: {} }))).statusCode, 401);
  const v = await call('validate-coupon', ev({ json: {} }));
  assert.equal(v.statusCode, 401); assert.equal(v.data.valid, false);
});
await t('admin endpoints refuse anonymous callers', async () => {
  for (const name of ['admin-create-order', 'notify-order-status', 'send-newsletter']) assert.equal((await call(name, ev({ json: {} }))).statusCode, 401, name);
});
await t('wrong HTTP method is 405', async () => {
  for (const name of ['create-razorpay-order', 'verify-payment', 'submit-enquiry', 'subscribe', 'enquiry-upload-url']) assert.equal((await call(name, ev({ httpMethod: 'GET' }))).statusCode, 405, name);
});
await t('enquiry-upload-url: SVG, too many and too large files are refused before anything is stored', async () => {
  const bad = [
    { files: [{ type: 'image/svg+xml', size: 100 }] },
    { files: Array.from({ length: 6 }, () => ({ type: 'image/png', size: 100 })) },
    { files: [{ type: 'application/pdf', size: 10 * 1024 * 1024 + 1 }] },
    { files: [] },
  ];
  for (const json of bad) assert.equal((await call('enquiry-upload-url', ev({ json }))).statusCode, 400, JSON.stringify(json).slice(0, 60));
});
await t('submit-enquiry: honeypot pretends success; missing name or phone is 400', async () => {
  assert.deepEqual((await call('submit-enquiry', ev({ json: { website: 'spam' } }))).data, { ok: true });
  assert.equal((await call('submit-enquiry', ev({ json: { type: 'contact', name: 'A', phone: '1' } }))).statusCode, 400);
  assert.equal((await call('submit-enquiry', ev({ body: 'not json' }))).statusCode, 400);
});
await t('subscribe: invalid email is 400, honeypot pretends success', async () => {
  assert.equal((await call('subscribe', ev({ json: { email: 'nope' } }))).statusCode, 400);
  assert.deepEqual((await call('subscribe', ev({ json: { email: 'a@b.co', website: 'x' } }))).data, { ok: true });
});
await t('newsletter-link: a forged link redirects to status=invalid; one-click POST answers 400', async () => {
  const q = { a: 'unsub', e: 'a@b.co', t: 'forged' };
  const g = await call('newsletter-link', ev({ httpMethod: 'GET', queryStringParameters: q }));
  assert.equal(g.statusCode, 302); assert.equal(g.headers!.Location, 'https://example.test/newsletter?status=invalid');
  const p = await call('newsletter-link', ev({ httpMethod: 'POST', queryStringParameters: q }));
  assert.equal(p.statusCode, 400);
  assert.equal(lib.mailToken('unsub', 'A@B.co'), lib.mailToken('unsub', 'a@b.co'), 'tokens ignore email case');
});
await t('robots: private areas are disallowed and the sitemap is listed', async () => {
  const r = await (await fn('robots'))(ev({ httpMethod: 'GET' }), {});
  for (const p of ['/admin', '/checkout', '/account', '/invoice/']) assert.match(r.body!, new RegExp(`Disallow: ${p}`));
  assert.match(r.body!, /Sitemap: https:\/\/example\.test\/sitemap\.xml/);
});

console.log(`\n${n} checks passed`);
