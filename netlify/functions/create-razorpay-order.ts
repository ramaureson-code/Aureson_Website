import { adminClient, endpoint, env, HttpError, isPhone, json, mustBeUser, normalizePhone, readJson, str } from './_lib';
import { buildQuote } from './_pricing';
import { razorpay } from './_razorpay';

/** Minutes the stock and coupon stay held while the customer pays. Checkout closes the Razorpay window after 15. */
const HOLD_MINUTES = 30;

/**
 * Starts an online payment. Prices, discounts, coupon and shipping are computed here from the database; the browser's
 * numbers are never used. The order, its items and the holds are created in one transaction (create_online_order).
 */
export const handler = endpoint({ name: 'create-razorpay-order', methods: ['POST'], failMessage: 'Could not start payment. Please try again.' }, async (event) => {
  const db = adminClient();
  const user = await mustBeUser(db, event.headers, 'Please sign in to place an order.');
  const body = readJson(event);
  const a = (body.address ?? {}) as Record<string, unknown>;
  const address = {
    name: str(a.name, 120), phone: normalizePhone(a.phone),
    line1: str(a.line1, 200), line2: str(a.line2, 200), city: str(a.city, 80), state: str(a.state, 60), pincode: str(a.pincode, 10),
  };
  if (!address.name || !address.line1 || !address.city) throw new HttpError(400, 'Please complete the address.');
  if (!isPhone(address.phone)) throw new HttpError(400, 'Enter a valid phone number.');
  if (!/^\d{6}$/.test(address.pincode)) throw new HttpError(400, 'Enter a valid 6-digit pincode.');

  const q = await buildQuote(db, body.items, address.state, body.couponCode, user.id);
  if (q.amountPaise < 100) throw new HttpError(400, 'Order total too small.');

  const { data: created, error } = await db.rpc('create_online_order', {
    p: {
      user_id: user.id, items: q.orderItems, subtotal: q.subtotal, shipping: q.shipping, total: q.total,
      discount_total: q.couponAmount, coupon_code: q.couponCode, address, email: user.email ?? null, phone: address.phone,
      hold_minutes: HOLD_MINUTES,
    },
  });
  if (error) {
    if (/out_of_stock/.test(error.message)) throw new HttpError(409, 'Sorry, someone else just took the last pieces of an item in your cart. Please review your cart.');
    if (/coupon_used_up/.test(error.message)) throw new HttpError(409, 'This coupon has been fully used.');
    if (/coupon_invalid/.test(error.message)) throw new HttpError(400, 'This coupon is no longer valid.');
    throw error;
  }
  const order = created as { id: string; order_number: string };
  // If anything below fails, the order never existed: deleting it also removes its items and holds.
  const discard = async () => { const { error: dErr } = await db.from('orders').delete().eq('id', order.id); if (dErr) console.error('could not discard order', order.id, dErr); };

  let rzp;
  try {
    rzp = await razorpay<{ id?: string; error?: { description?: string } }>('/orders', {
      method: 'POST',
      body: JSON.stringify({ amount: q.amountPaise, currency: 'INR', receipt: order.order_number, notes: { order_id: order.id } }),
    });
  } catch (e) { await discard(); throw e; }
  if (!rzp.ok || !rzp.data.id) {
    await discard();
    console.error('Razorpay order error', rzp.status, rzp.data?.error?.description);
    throw new HttpError(502, 'Payment gateway error. Please try again.');
  }

  const { error: pErr } = await db.from('payments').insert({ order_id: order.id, razorpay_order_id: rzp.data.id, amount_paise: q.amountPaise });
  if (pErr) { await discard(); throw pErr; }

  return json(200, {
    orderId: order.id, orderNumber: order.order_number, razorpayOrderId: rzp.data.id, amountPaise: q.amountPaise,
    subtotal: q.subtotal, shipping: q.shipping, total: q.total, keyId: env('RAZORPAY_KEY_ID'),
  });
});
