import { adminClient, clientIp, endpoint, hashKey, HttpError, isEmail, json, mailToken, rateLimit, readJson } from './_lib';
import { esc, layout, sendMail, siteUrl } from './_mail';

/** Newsletter signup with double opt-in: nobody gets campaigns until they click the link we email them. */
export const handler = endpoint({ name: 'subscribe', methods: ['POST'], failMessage: 'Could not subscribe right now.' }, async (event) => {
  const b = readJson(event);
  if (b.website) return json(200, { ok: true });                              // honeypot
  const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  const db = adminClient();
  // Stops one visitor from using the form to send confirmation emails to many strangers.
  if (!(await rateLimit(db, `subscribe:ip:${hashKey(clientIp(event))}`, 10, 3600))) throw new HttpError(429, 'Too many sign-ups from your connection. Please try again later.');

  const { data: ex, error } = await db.from('subscribers').select('id, is_subscribed, confirm_sent_at').eq('email', email).maybeSingle();
  if (error) throw error;
  if (ex?.is_subscribed) return json(200, { ok: true, message: 'You are already subscribed.' });
  if (ex?.confirm_sent_at && Date.now() - Date.parse(ex.confirm_sent_at) < 10 * 60_000) return json(200, { ok: true, message: 'Please check your inbox for the confirmation email.' });
  const link = `${siteUrl()}/.netlify/functions/newsletter-link?a=confirm&e=${encodeURIComponent(email)}&t=${mailToken('confirm', email)}`;
  const now = new Date().toISOString();
  const { error: wErr } = ex
    ? await db.from('subscribers').update({ confirm_sent_at: now }).eq('id', ex.id)
    : await db.from('subscribers').insert({ email, source: String(b.source || 'footer').slice(0, 40), confirm_sent_at: now });
  if (wErr) throw wErr;
  const sent = await sendMail({ to: email, subject: 'Confirm your Aureson subscription', html: layout('One last step', `<p>Tap the button to confirm that you want offers and news from Aureson Apparels.</p><p><a href="${esc(link)}" style="background:#e5232d;color:#fff;padding:12px 22px;border-radius:99px;text-decoration:none;font-weight:bold">Confirm subscription</a></p><p style="color:#58616b;font-size:12px">If you did not ask for this, ignore this email and nothing will happen.</p>`) });
  return json(200, { ok: true, message: sent ? 'Almost done! Check your inbox to confirm.' : 'Thanks! We could not send the confirmation email right now. Please try again later.' });
});
