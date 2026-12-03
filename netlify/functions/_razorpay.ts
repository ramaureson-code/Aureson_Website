import type { SupabaseClient } from '@supabase/supabase-js';
import { env, hmacHex, safeEqualHex } from './_lib';
import { alertSales, notifyOrderPaid } from './_mail';

const API = 'https://api.razorpay.com/v1';

export interface RzpResult<T> { ok: boolean; status: number; data: T }

/** Razorpay REST call with basic auth and an 8-second timeout (a hung call must not use up the whole function). */
export async function razorpay<T = any>(path: string, init: RequestInit = {}): Promise<RzpResult<T>> {
  const auth = 'Basic ' + Buffer.from(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`).toString('base64');
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(8000),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/** Signature Razorpay Checkout returns to the browser: HMAC(order_id|payment_id, key secret). */
export function checkoutSignatureValid(orderId: string, paymentId: string, signature: string): boolean {
  return safeEqualHex(hmacHex(env('RAZORPAY_KEY_SECRET'), `${orderId}|${paymentId}`), signature);
}

/** Signature on webhook deliveries: HMAC(raw body, webhook secret). */
export function webhookSignatureValid(rawBody: string, signature: string): boolean {
  return Boolean(signature) && safeEqualHex(hmacHex(env('RAZORPAY_WEBHOOK_SECRET'), rawBody), signature);
}

export type ConfirmOutcome = 'paid' | 'already_paid' | 'review' | 'unknown_order' | 'amount_mismatch';

/** Razorpay's payment.method (upi, card, netbanking, wallet, emi, cardless_emi, paylater), kept short and plain. */
export const cleanMethod = (m: unknown): string | null => (typeof m === 'string' && /^[a-z_]{2,30}$/.test(m) ? m : null);

/**
 * The one way an online payment is confirmed: verify-payment, razorpay-webhook and housekeeping all come here.
 * mark_payment_paid() is atomic and idempotent, so the three can race safely. Emails go out on the first confirmation only.
 */
export async function confirmPayment(db: SupabaseClient, rzpOrderId: string, rzpPaymentId: string, amountPaise: number, method?: string | null): Promise<ConfirmOutcome> {
  const { data, error } = await db.rpc('mark_payment_paid', {
    p_rzp_order_id: rzpOrderId, p_rzp_payment_id: rzpPaymentId, p_amount_paise: amountPaise, p_method: cleanMethod(method),
  });
  if (error) {
    if (/payment not found/.test(error.message)) return 'unknown_order';
    if (/amount mismatch/.test(error.message)) {
      console.error('Payment amount does not match the order', { rzpOrderId, rzpPaymentId, amountPaise });
      await alertSales(`Payment amount mismatch on ${rzpOrderId}`,
        `<p>Razorpay payment <strong>${rzpPaymentId}</strong> for order <strong>${rzpOrderId}</strong> does not match the order amount. The order was NOT marked paid. Check it in the Razorpay dashboard.</p>`);
      return 'amount_mismatch';
    }
    throw error;
  }
  const outcome = data as 'paid' | 'already_paid' | 'review';
  if (outcome === 'paid') await notifyOrderPaid(db, rzpOrderId);
  if (outcome === 'review') {
    const { data: pay } = await db.from('payments').select('orders(order_number, status)').eq('razorpay_order_id', rzpOrderId).maybeSingle();
    const o = (pay as any)?.orders;
    await alertSales(`Payment received for ${o?.status ?? 'a closed'} order ${o?.order_number ?? rzpOrderId}`,
      `<p>Razorpay payment <strong>${rzpPaymentId}</strong> was captured for order <strong>${o?.order_number ?? rzpOrderId}</strong>, which is <strong>${o?.status ?? 'closed'}</strong>.</p><p>Refund it in the Razorpay dashboard, or reinstate the order in Admin &rarr; Orders.</p>`);
  }
  return outcome;
}
