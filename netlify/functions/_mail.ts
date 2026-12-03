import type { SupabaseClient } from '@supabase/supabase-js';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export const inrFmt = (n: number) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const RESEND = 'https://api.resend.com';
const mailConfig = () => {
  const key = process.env.RESEND_API_KEY; const from = process.env.MAIL_FROM;
  if (!key || !from) { console.warn('Email skipped: RESEND_API_KEY or MAIL_FROM is not set'); return null; }
  return { key, from };
};

/** Sends through Resend. Never throws: email problems must not break orders or enquiries. */
export async function sendMail(opts: { to: string | string[]; subject: string; html: string; replyTo?: string; idempotencyKey?: string }): Promise<boolean> {
  const cfg = mailConfig(); if (!cfg) return false;
  try {
    const res = await fetch(`${RESEND}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json', ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}) },
      body: JSON.stringify({ from: cfg.from, to: Array.isArray(opts.to) ? opts.to : [opts.to], subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) { console.error('Resend error', res.status, await res.text()); return false; }
    return true;
  } catch (e) { console.error('Resend request failed', e); return false; }
}

export const salesEmail = () => process.env.MAIL_TO_SALES || 'sales@auresonapparels.com';
export const siteUrl = () => (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');

export function layout(title: string, body: string): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;background:#e8ebef;padding:24px"><div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #d9dee4">
  <div style="background:#1d2126;color:#fff;padding:18px 24px"><strong style="font-size:18px;letter-spacing:.05em">AURESON</strong> <span style="color:#e5232d;font-size:11px;letter-spacing:.25em">BE SPORTIVE</span></div>
  <div style="padding:24px;color:#1d2126;font-size:14px;line-height:1.6"><h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>${body}</div>
  <div style="padding:14px 24px;background:#f3f5f8;color:#58616b;font-size:12px">Aureson Apparels · Tiruppur, Tamil Nadu · ${esc(salesEmail())}</div></div></div>`;
}

/** Something a person must act on (money for a cancelled order, an amount mismatch). Goes to the sales inbox. */
export async function alertSales(subject: string, html: string): Promise<void> {
  await sendMail({ to: salesEmail(), subject: `[Action needed] ${subject}`, html: layout(subject, html) });
}

const rows = (items: { product_name: string; color: string; size: string; quantity: number; unit_price: number }[]) =>
  items.map((i) => `<tr><td style="padding:6px 0">${esc(i.product_name)} <span style="color:#58616b">(${esc(i.color)}/${esc(i.size)}) × ${i.quantity}</span></td><td style="text-align:right">${inrFmt(i.unit_price * i.quantity)}</td></tr>`).join('');

/** Customer (and optionally sales) email for an order. Used for paid online orders and admin-created orders. */
export async function emailOrder(db: SupabaseClient, orderId: string, opts: { subject?: (n: string) => string; intro?: string; toSales?: boolean } = {}): Promise<void> {
  try {
    const { data: o } = await db.from('orders').select('*, order_items(*)').eq('id', orderId).maybeSingle();
    if (!o) return;
    const a = (o.shipping_address ?? {}) as Record<string, string>;
    const table = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows(o.order_items)}<tr><td style="padding-top:10px;border-top:1px solid #d9dee4">Shipping</td><td style="text-align:right;border-top:1px solid #d9dee4;padding-top:10px">${inrFmt(o.shipping)}</td></tr>${Number(o.discount_total) > 0 ? `<tr><td>Discount${o.coupon_code ? ' ' + esc(o.coupon_code) : ''}</td><td style="text-align:right">-${inrFmt(o.discount_total)}</td></tr>` : ''}<tr><td style="padding-top:6px"><strong>Total</strong></td><td style="text-align:right;padding-top:6px"><strong>${inrFmt(o.total)}</strong></td></tr></table>`;
    const addr = `<p style="margin:14px 0 0;color:#58616b">Ship to: ${esc(a.name)}, ${esc(a.line1)} ${esc(a.line2 || '')}, ${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)} · ${esc(a.phone)}</p>`;
    const inv = o.invoice_number && siteUrl() && o.user_id ? `<p style="margin-top:14px"><a href="${esc(siteUrl())}/invoice/${esc(o.id)}" style="background:#e5232d;color:#fff;padding:10px 18px;border-radius:99px;text-decoration:none;font-weight:bold">View GST invoice ${esc(o.invoice_number)}</a><br><span style="color:#58616b;font-size:12px">Sign in to your account to open it.</span></p>` : (o.invoice_number ? `<p style="color:#58616b">Invoice no. ${esc(o.invoice_number)}. Reply to this email if you need a copy.</p>` : '');
    // Idempotency keys: a retried webhook or a double call can never send the same confirmation twice.
    if (o.contact_email) await sendMail({ to: o.contact_email, subject: (opts.subject ?? ((n) => `Order ${n} confirmed`))(o.order_number), html: layout(`Order ${o.order_number}`, `<p>${esc(opts.intro ?? 'We have received your payment. We will update you by email and WhatsApp as your order moves.')}</p>${table}${addr}${inv}`), replyTo: salesEmail(), idempotencyKey: `order-${o.id}-customer` });
    if (opts.toSales) await sendMail({ to: salesEmail(), subject: `New paid order ${o.order_number} (${inrFmt(o.total)})`, html: layout(`New paid order ${o.order_number}`, `${table}${addr}<p>Customer: ${esc(o.contact_email)}</p>${o.admin_note ? `<p style="background:#fff4e5;padding:10px;border-radius:8px;white-space:pre-wrap">${esc(o.admin_note)}</p>` : ''}`), idempotencyKey: `order-${o.id}-sales` });
  } catch (e) { console.error('emailOrder failed', e); }
}

/** Called once when an online order becomes paid. */
export async function notifyOrderPaid(db: SupabaseClient, razorpayOrderId: string): Promise<void> {
  const { data: pay } = await db.from('payments').select('order_id').eq('razorpay_order_id', razorpayOrderId).maybeSingle();
  if (pay) await emailOrder(db, pay.order_id, { toSales: true });
}

/**
 * Resend batch API: up to 100 messages per call, about 2 calls a second on the default plan.
 * Each chunk carries an idempotency key, so a retried send never mails anyone twice. Returns how many were accepted.
 */
export async function sendBatch(
  messages: { to: string; subject: string; html: string; headers?: Record<string, string> }[],
  opts: { idempotencyPrefix?: string } = {},
): Promise<number> {
  const cfg = mailConfig(); if (!cfg) return 0;
  let ok = 0;
  for (let i = 0, chunkNo = 0; i < messages.length; i += 100, chunkNo++) {
    const chunk = messages.slice(i, i + 100);
    const started = Date.now();
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`${RESEND}/emails/batch`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json', ...(opts.idempotencyPrefix ? { 'Idempotency-Key': `${opts.idempotencyPrefix}-${chunkNo}` } : {}) },
          body: JSON.stringify(chunk.map((m) => ({ from: cfg.from, to: [m.to], subject: m.subject, html: m.html, headers: m.headers, reply_to: salesEmail() }))),
          signal: AbortSignal.timeout(10000),
        });
        if (res.status === 429 && attempt < 2) { await sleep(Math.min(4000, 1000 * (Number(res.headers.get('retry-after')) || 1))); continue; }
        if (res.ok) ok += chunk.length; else console.error('Resend batch error', res.status, await res.text());
      } catch (e) { console.error('Resend batch failed', e); }
      break;
    }
    const spent = Date.now() - started;
    if (i + 100 < messages.length && spent < 550) await sleep(550 - spent);
  }
  return ok;
}
