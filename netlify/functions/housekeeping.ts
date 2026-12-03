import type { Handler } from '@netlify/functions';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminClient } from './_lib';
import { confirmPayment, razorpay, razorpayConfigured } from './_razorpay';

/**
 * Scheduled job (netlify.toml: every 15 minutes). Not reachable by URL in production.
 *
 *  1. Online orders still unpaid EXPIRE_AFTER_MINUTES after checkout: ask Razorpay first.
 *       captured payment  -> confirm it (a missed webhook; the customer gets their emails)
 *       authorized payment (under a day old) -> leave it, auto-capture will settle it
 *       otherwise          -> status 'expired' (holds released; a payment that still arrives reinstates the order)
 *     If Razorpay cannot be reached the order is left for the next run: nothing is expired blind.
 *  2. Enquiry files that were never attached to an enquiry (or whose enquiry was deleted) are deleted after a day.
 *  3. Old rate-limit rows, leftover stock holds and processed webhook logs older than 90 days are purged.
 *
 * Manual orders are never expired: an admin is tracking that customer and cancels by hand.
 */
const EXPIRE_AFTER_MINUTES = 120;   // checkout closes the payment window after 15 minutes; the stock hold lasts 30
const BATCH = 25;
const TIME_BUDGET_MS = 20_000;      // scheduled functions get 30 seconds

type Outcome = 'confirmed' | 'expired' | 'skipped';

export const handler: Handler = async () => {
  const started = Date.now();
  const report: Record<string, unknown> = { confirmed: 0, expired: 0, skipped: 0, uploadsRemoved: 0 };
  try {
    const db = adminClient();
    await settleStaleOrders(db, report, started);
    report.uploadsRemoved = await removeUnclaimedUploads(db);
    const { data, error } = await db.rpc('purge_housekeeping');
    if (error) throw error;
    report.purged = data;
  } catch (e) {
    console.error('housekeeping failed', e, JSON.stringify(report));
    return { statusCode: 500, body: '' };
  }
  console.log('housekeeping', JSON.stringify(report));
  return { statusCode: 200, body: JSON.stringify(report) };
};

async function settleStaleOrders(db: SupabaseClient, report: Record<string, unknown>, started: number) {
  if (!razorpayConfigured()) { console.warn('housekeeping: Razorpay keys not set, stale orders left untouched'); return; }
  const cutoff = new Date(Date.now() - EXPIRE_AFTER_MINUTES * 60_000).toISOString();
  const { data: stale, error } = await db.from('orders')
    .select('id, created_at, payments(razorpay_order_id)')
    .eq('status', 'pending_payment').eq('source', 'online').lt('created_at', cutoff)
    .order('created_at').limit(BATCH);
  if (error) throw error;
  for (const o of (stale ?? []) as { id: string; created_at: string; payments: { razorpay_order_id: string }[] }[]) {
    if (Date.now() - started > TIME_BUDGET_MS) break;
    let outcome: Outcome;
    try { outcome = await settle(db, o); }
    catch (e) { console.error('housekeeping: could not settle order', o.id, e); outcome = 'skipped'; }
    report[outcome] = (report[outcome] as number) + 1;
  }
}

async function settle(db: SupabaseClient, o: { id: string; created_at: string; payments: { razorpay_order_id: string }[] }): Promise<Outcome> {
  const rzpOrderId = o.payments?.[0]?.razorpay_order_id;
  if (rzpOrderId) {
    const r = await razorpay<{ items?: { id: string; status: string; amount: number; method?: string }[] }>(`/orders/${encodeURIComponent(rzpOrderId)}/payments`);
    if (!r.ok) return 'skipped';
    const payments = r.data.items ?? [];
    const captured = payments.find((p) => p.status === 'captured');
    if (captured) {
      const outcome = await confirmPayment(db, rzpOrderId, captured.id, Number(captured.amount), captured.method);
      if (outcome === 'paid' || outcome === 'already_paid' || outcome === 'review') return 'confirmed';
      return 'skipped';                                         // amount mismatch: sales has been alerted
    }
    const ageHours = (Date.now() - Date.parse(o.created_at)) / 3_600_000;
    if (payments.some((p) => p.status === 'authorized') && ageHours < 24) return 'skipped';
  }
  const { error } = await db.from('orders').update({ status: 'expired' }).eq('id', o.id).eq('status', 'pending_payment');
  if (error) throw error;
  return 'expired';
}

async function removeUnclaimedUploads(db: SupabaseClient): Promise<number> {
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { data, error } = await db.from('enquiry_uploads').select('path').is('enquiry_id', null).lt('created_at', dayAgo).limit(100);
  if (error) throw error;
  const paths = (data ?? []).map((r) => r.path as string);
  if (!paths.length) return 0;
  const { error: rmErr } = await db.storage.from('enquiry-uploads').remove(paths);   // files never uploaded are simply absent
  if (rmErr) { console.error('housekeeping: could not delete enquiry files', rmErr); return 0; }
  const { error: dErr } = await db.from('enquiry_uploads').delete().in('path', paths);
  if (dErr) throw dErr;
  return paths.length;
}
