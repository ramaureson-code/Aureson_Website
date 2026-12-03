import { adminClient, endpoint, HttpError, json, rawBody } from './_lib';
import { cleanMethod, confirmPayment, webhookSignatureValid } from './_razorpay';

/**
 * Razorpay -> this endpoint. Configure in Razorpay Dashboard -> Webhooks:
 *   URL: https://<your-site>/.netlify/functions/razorpay-webhook
 *   Events: payment.captured, payment.failed, order.paid
 * The signature is checked on the RAW body. Each event id is recorded first, so a repeated delivery changes nothing.
 * Answers 500 only for problems worth retrying (database down); events it can never process are acknowledged.
 */
export const handler = endpoint({ name: 'razorpay-webhook', methods: ['POST'], failMessage: 'Webhook processing failed' }, async (event) => {
  const raw = rawBody(event);
  if (!webhookSignatureValid(raw, event.headers['x-razorpay-signature'] || '')) throw new HttpError(400, 'Invalid signature');

  let evt: any;
  try { evt = JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid payload'); }
  const pay = evt.payload?.payment?.entity;
  const ord = evt.payload?.order?.entity;
  const eventId = String(event.headers['x-razorpay-event-id'] || `${evt.event}:${pay?.id ?? ord?.id}`).slice(0, 120);
  const db = adminClient();

  const { error: insErr } = await db.from('webhook_events').insert({ event_id: eventId, event_type: String(evt.event).slice(0, 60) });
  if (insErr) {
    if (insErr.code !== '23505') throw insErr;                     // not a duplicate: a real database problem, let Razorpay retry
    const { data: existing } = await db.from('webhook_events').select('processed').eq('event_id', eventId).maybeSingle();
    if (existing?.processed) return json(200, { status: 'duplicate' });
  }

  let status = 'ok';
  switch (evt.event) {
    case 'payment.captured':
    case 'order.paid': {
      const rzpOrderId = pay?.order_id ?? ord?.id;
      const rzpPaymentId = pay?.id;
      const amount = Number(pay?.amount ?? ord?.amount_paid);
      if (rzpOrderId && rzpPaymentId && amount) {
        const outcome = await confirmPayment(db, rzpOrderId, rzpPaymentId, amount, pay?.method);
        if (outcome === 'unknown_order') { console.warn('webhook: payment for an order this site does not know', rzpOrderId); status = 'ignored'; }
        if (outcome === 'amount_mismatch') status = 'ignored';
      } else {
        console.warn('webhook: event without order / payment id', evt.event);
      }
      break;
    }
    case 'payment.failed':
      if (pay?.order_id) {
        const { error } = await db.rpc('mark_payment_failed', { p_rzp_order_id: pay.order_id, p_reason: pay.error_description ?? null, p_method: cleanMethod(pay.method) });
        if (error) throw error;
      }
      break;
    default:
      break;                                                       // other event types are acknowledged and ignored
  }
  const { error: doneErr } = await db.from('webhook_events').update({ processed: true }).eq('event_id', eventId);
  if (doneErr) throw doneErr;
  return json(200, { status });
});
