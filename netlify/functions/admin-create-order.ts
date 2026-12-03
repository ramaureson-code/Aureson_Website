import { adminClient, endpoint, HttpError, isEmail, isPhone, isUuid, json, mustBeAdmin, normalizePhone, readJson, str } from './_lib';
import { emailOrder } from './_mail';
import { shippingConfig } from './_pricing';
import { computeShipping, INDIAN_STATES } from '../../shared/shipping';
import { cleanTiers, priceLines, round2 } from '../../shared/pricing';

const STATUSES = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered'];
const METHODS = ['cash', 'upi', 'bank', 'cod', 'other'];

/**
 * Admin-only: record a phone / WhatsApp / counter order. Prices default to the shop price, or are overridden per line.
 * Awaiting payment (pending_payment) takes no stock and gets no invoice number; both happen when the order becomes paid,
 * here or later in Admin -> Orders.
 */
export const handler = endpoint({ name: 'admin-create-order', methods: ['POST'], failMessage: 'Could not create the order.' }, async (event) => {
  const db = adminClient();
  await mustBeAdmin(db, event.headers);
  const b = readJson(event);
  const name = str(b.name, 120); const phone = normalizePhone(b.phone); const email = str(b.email, 160).toLowerCase();
  const a = (b.address ?? {}) as Record<string, unknown>;
  const address = { name, phone, line1: str(a.line1, 200), line2: str(a.line2, 200), city: str(a.city, 80), state: str(a.state, 60), pincode: str(a.pincode, 10) };
  if (!name || !address.line1 || !address.city) throw new HttpError(400, 'Enter the customer name and address.');
  if (!isPhone(phone)) throw new HttpError(400, 'Enter a valid phone number.');
  if (!(INDIAN_STATES as readonly string[]).includes(address.state)) throw new HttpError(400, 'Select a valid state.');
  if (email && !isEmail(email)) throw new HttpError(400, 'Enter a valid email.');
  const status = STATUSES.includes(b.status) ? b.status : 'paid';
  const method = METHODS.includes(b.paymentMethod) ? b.paymentMethod : 'cash';

  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length || items.length > 50) throw new HttpError(400, 'Add at least one item.');
  if (!items.every((i: any) => isUuid(i?.variantId))) throw new HttpError(400, 'Check the items and quantities.');
  const ids = [...new Set(items.map((i: any) => i.variantId as string))];
  const { data: variants, error } = await db.from('product_variants')
    .select('id, size, color, price_override, products!inner(id, name, price, weight_grams, image_urls, discount_percent, bulk_tiers)').in('id', ids);
  if (error) throw error;
  const byId = new Map((variants ?? []).map((v: any) => [v.id, v]));
  const lines = items.map((i: any) => {
    const v: any = byId.get(i.variantId); const q = Number(i.quantity);
    if (!v || !Number.isInteger(q) || q < 1 || q > 5000) throw new HttpError(400, 'Check the items and quantities.');
    const ov = i.unitPrice === '' || i.unitPrice == null ? null : Number(i.unitPrice);
    if (ov !== null && (!Number.isFinite(ov) || ov < 0)) throw new HttpError(400, 'Invalid price override.');
    return { v, q, ov };
  });

  const priced = priceLines(lines.map((l: any) => ({ productId: l.v.products.id, basePrice: Number(l.v.price_override ?? l.v.products.price), quantity: l.q, discount_percent: Number(l.v.products.discount_percent) || 0, bulk_tiers: cleanTiers(l.v.products.bulk_tiers) })));
  const orderItems = lines.map((l: any, i: number) => ({ variant_id: l.v.id, product_name: l.v.products.name, size: l.v.size, color: l.v.color, unit_price: l.ov ?? priced.lines[i].unit, list_price: priced.lines[i].list, quantity: l.q, image_url: l.v.products.image_urls?.[0] ?? null }));
  const subtotal = round2(orderItems.reduce((s: number, i: { unit_price: number; quantity: number }) => s + i.unit_price * i.quantity, 0));
  const discount = Math.min(subtotal, Math.max(0, Number(b.discount) || 0));
  const shipping = b.shipping === '' || b.shipping == null
    ? computeShipping(address.state, lines.map((l: any) => ({ quantity: l.q, weightGrams: l.v.products.weight_grams })), await shippingConfig(db))
    : Math.max(0, Number(b.shipping) || 0);
  const total = round2(subtotal - discount + shipping);

  const { data: res, error: rErr } = await db.rpc('create_manual_order', { p: { status, payment_method: method, subtotal, shipping, discount_total: discount, total, address, email, phone, note: str(b.note, 500), items: orderItems } });
  if (rErr) {
    const m = /out_of_stock:(\d+)/.exec(rErr.message);
    if (m) throw new HttpError(409, `Not enough stock (${m[1]} available) for one of the items.`);
    throw rErr;
  }
  const created = res as { id: string; order_number: string };
  if (b.sendEmail && email && status !== 'pending_payment') await emailOrder(db, created.id, { subject: (n) => `Your Aureson order ${n}`, intro: 'Thank you for your order. Here is a summary.' });
  return json(200, { ok: true, id: created.id, orderNumber: created.order_number });
});
