import { adminClient, endpoint, HttpError, isUuid, json, mustBeUser, readJson } from './_lib';
import { checkoutSignatureValid, confirmPayment, razorpay } from './_razorpay';

const isRzpId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 100;

/**
 * Called by the browser after Razorpay Checkout succeeds. The browser callback is NOT trusted: the signature is checked,
 * then the payment is fetched from Razorpay, then the database is updated.
 * 202 { status: 'pending' } means "not settled yet": the webhook (or the housekeeping job) finishes the order.
 */
export const handler = endpoint({ name: 'verify-payment', methods: ['POST'], failMessage: 'Verification failed. If money was deducted, your order will update shortly.' }, async (event) => {
  const db = adminClient();
  const user = await mustBeUser(db, event.headers, 'Not signed in.');
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = readJson(event);
  if (!isUuid(orderId) || !isRzpId(razorpay_order_id) || !isRzpId(razorpay_payment_id) || !isRzpId(razorpay_signature)) {
    throw new HttpError(400, 'Invalid request.');
  }

  // The order must belong to the caller and match the Razorpay order.
  const { data: pay, error } = await db.from('payments')
    .select('razorpay_order_id, amount_paise, status, orders!inner(user_id)')
    .eq('order_id', orderId).eq('razorpay_order_id', razorpay_order_id).maybeSingle();
  if (error) throw error;
  if (!pay || (pay as any).orders.user_id !== user.id) throw new HttpError(404, 'Order not found.');
  if (pay.status === 'paid') return json(200, { status: 'paid' });

  if (!checkoutSignatureValid(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    throw new HttpError(400, 'Payment signature mismatch.');
  }

  // Double-check with Razorpay directly. If Razorpay cannot be reached, the signature is already valid, so the customer
  // is sent to the "confirming" page (not told the payment failed, which could make them pay twice).
  let p;
  try { p = await razorpay<{ order_id?: string; amount?: number; status?: string; method?: string }>(`/payments/${encodeURIComponent(razorpay_payment_id)}`); }
  catch (e) { console.warn('verify-payment: Razorpay unreachable, leaving it to the webhook', e); return json(202, { status: 'pending' }); }
  if (p.status >= 500) return json(202, { status: 'pending' });
  if (!p.ok || p.data.order_id !== razorpay_order_id || Number(p.data.amount) !== Number(pay.amount_paise)) {
    throw new HttpError(400, 'Payment could not be verified.');
  }
  if (p.data.status !== 'captured') return json(202, { status: 'pending' });

  await confirmPayment(db, razorpay_order_id, razorpay_payment_id, Number(pay.amount_paise), p.data.method);
  return json(200, { status: 'paid' });
});
