import type { Handler } from '@netlify/functions';
import { adminClient, json, mailToken, safeEqualHex } from './_lib';
import { esc, layout, sendMail, siteUrl } from './_mail';

const back = (status: string) => ({ statusCode: 302, headers: { Location: `${siteUrl() || ''}/newsletter?status=${status}`, 'Cache-Control': 'no-store' }, body: '' });

/**
 * ?a=confirm|unsub&e=<email>&t=<signed token>. Works from a mail client without signing in.
 *   GET  : the link in an email; redirects to /newsletter?status=...
 *   POST : one-click unsubscribe from the mail app (RFC 8058, the List-Unsubscribe-Post header); answers 200.
 */
export const handler: Handler = async (event) => {
  const oneClick = event.httpMethod === 'POST';
  if (!oneClick && event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed' });
  const reply = (status: string) => (oneClick ? json(status === 'invalid' ? 400 : 200, { status }) : back(status));
  try {
    const q = event.queryStringParameters || {};
    const action = q.a === 'confirm' ? 'confirm' : q.a === 'unsub' ? 'unsub' : '';
    const email = String(q.e || '').trim().toLowerCase();
    if (!action || !email || (oneClick && action !== 'unsub') || !safeEqualHex(mailToken(action, email), String(q.t || ''))) return reply('invalid');
    const db = adminClient();
    if (action === 'unsub') {
      const { error } = await db.from('subscribers').update({ is_subscribed: false, unsubscribed_at: new Date().toISOString() }).eq('email', email);
      if (error) throw error;
      return reply('unsubscribed');
    }
    const { data: ex, error } = await db.from('subscribers').select('id, is_subscribed').eq('email', email).maybeSingle();
    if (error) throw error;
    if (!ex) return reply('invalid');
    if (!ex.is_subscribed) {
      const { error: uErr } = await db.from('subscribers').update({ is_subscribed: true, unsubscribed_at: null }).eq('id', ex.id);
      if (uErr) throw uErr;
      const { data: c } = await db.from('site_content').select('value').eq('key', 'newsletter_coupon').maybeSingle();
      const code = String(c?.value || '').trim().toUpperCase();
      const body = code ? `<p>Welcome aboard! Use code <strong style="font-size:18px">${esc(code)}</strong> at checkout.</p>` : '<p>Welcome aboard! You will hear from us about new arrivals and offers.</p>';
      await sendMail({ to: email, subject: 'Welcome to Aureson', html: layout('You are subscribed', body), idempotencyKey: `welcome-${ex.id}` });
    }
    return reply('confirmed');
  } catch (e) { console.error('newsletter-link failed', e); return reply('invalid'); }
};
