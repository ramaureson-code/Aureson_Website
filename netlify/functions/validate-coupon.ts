import { adminClient, endpoint, json, mustBeUser, readJson } from './_lib';
import { buildQuote } from './_pricing';

/** Checkout preview: server-side price, discount, coupon and shipping for the current cart. Counts no coupon use. */
export const handler = endpoint({ name: 'validate-coupon', methods: ['POST'], failMessage: 'Could not check the coupon.', errorExtra: { valid: false } }, async (event) => {
  const db = adminClient();
  const user = await mustBeUser(db, event.headers);
  const b = readJson(event);
  const q = await buildQuote(db, b.items, typeof b.state === 'string' && b.state ? b.state : null, b.couponCode, user.id);
  return json(200, { valid: true, subtotal: q.subtotal, listTotal: q.listTotal, couponAmount: q.couponAmount, couponCode: q.couponCode, shipping: q.shipping, total: q.total });
});
