import type { Handler } from '@netlify/functions';
import { adminClient, env, hmacHex, json, safeEqualHex } from './_lib';
import { notifyOrderPaid } from './_mail';

/**
 * Razorpay → this endpoint. Configure in Razorpay Dashboard → Webhooks:
 *   URL: https://<your-site>/.netlify/functions/razorpay-webhook
 *   Events: payment.captured, payment.failed, order.paid
 * Signature is verified over the RAW body; duplicates are ignored via webhook_events.
 */
export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
    const sig = event.headers['x-razorpay-signature'] || '';
    const expected = hmacHex(env('RAZORPAY_WEBHOOK_SECRET'), raw);
    if (!sig || !safeEqualHex(expected, sig)) return json(400, { error: 'Invalid signature' });

    const evt = JSON.parse(raw);
    const eventId = event.headers['x-razorpay-event-id'] || `${evt.event}:${evt.payload?.payment?.entity?.id ?? evt.payload?.order?.entity?.id}`;
    const db = adminClient();

    // Idempotency: insert; if it already exists and was processed, acknowledge and stop.
    const { error: insErr } = await db.from('webhook_events').insert({ event_id: eventId, event_type: String(evt.event) });
    if (insErr) {
      const { data: existing } = await db.from('webhook_events').select('processed').eq('event_id', eventId).maybeSingle();
      if (existing?.processed) return json(200, { status: 'duplicate' });
    }

    const pay = evt.payload?.payment?.entity;
    switch (evt.event) {
      case 'payment.captured':
      case 'order.paid': {
        const payment = pay ?? evt.payload?.order?.entity;
        const rzpOrderId = pay?.order_id ?? evt.payload?.order?.entity?.id;
        const rzpPaymentId = pay?.id;
        const amount = Number(pay?.amount ?? evt.payload?.order?.entity?.amount_paid);
        if (rzpOrderId && rzpPaymentId && amount) {
          const { data: res, error } = await db.rpc('mark_payment_paid', { p_rzp_order_id: rzpOrderId, p_rzp_payment_id: rzpPaymentId, p_amount_paise: amount });
          if (error) throw error;
          if (res === 'paid') await notifyOrderPaid(db, rzpOrderId);
        } else if (!payment) console.warn('webhook: no payment entity');
        break;
      }
      case 'payment.failed':
        if (pay?.order_id) await db.rpc('mark_payment_failed', { p_rzp_order_id: pay.order_id, p_reason: pay.error_description });
        break;
      default:
        break; // ignored event types are still acknowledged
    }
    await db.from('webhook_events').update({ processed: true }).eq('event_id', eventId);
    return json(200, { status: 'ok' });
  } catch (e) {
    console.error('razorpay-webhook failed', e);
    return json(500, { error: 'Webhook processing failed' }); // Razorpay will retry
  }
};
