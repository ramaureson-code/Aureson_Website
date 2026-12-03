import { adminClient, endpoint, HttpError, isEmail, json, mailToken, mustBeAdmin, readJson } from './_lib';
import { esc, layout, sendBatch, sendMail, siteUrl } from './_mail';

/** Keeps one send inside the function time limit (10 batch calls). Bigger lists must be split. */
const MAX_RECIPIENTS = 1000;
const toHtml = (text: string) => text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`).join('');

/**
 * Admin-only. { subject, body, testTo? }: with testTo it sends one test mail; otherwise to every confirmed subscriber.
 * The campaign row is written BEFORE sending (status 'sending') and updated after, so a send cut off by the time limit
 * is visible in Admin, and each batch carries an idempotency key so a retry cannot mail anyone twice.
 */
export const handler = endpoint({ name: 'send-newsletter', methods: ['POST'], failMessage: 'Could not send the newsletter.' }, async (event) => {
  const db = adminClient();
  await mustBeAdmin(db, event.headers);
  const b = readJson(event);
  const subject = String(b.subject || '').trim().slice(0, 150); const body = String(b.body || '').trim().slice(0, 8000);
  if (subject.length < 3 || body.length < 10) throw new HttpError(400, 'Write a subject and a message.');
  const unsubUrl = (e: string) => `${siteUrl()}/.netlify/functions/newsletter-link?a=unsub&e=${encodeURIComponent(e)}&t=${mailToken('unsub', e)}`;
  const html = (e: string) => layout(subject, `${toHtml(body)}<p style="margin-top:22px;font-size:12px;color:#58616b">You are receiving this because you subscribed on our website. <a href="${esc(unsubUrl(e))}">Unsubscribe</a></p>`);

  if (b.testTo) {
    const to = String(b.testTo).trim().toLowerCase();
    if (!isEmail(to)) throw new HttpError(400, 'Enter a valid test email.');
    const ok = await sendMail({ to, subject: `[TEST] ${subject}`, html: html(to) });
    return json(200, { ok, sent: ok ? 1 : 0, test: true });
  }

  // A double click (or a retry after a slow response) must not send the same campaign twice.
  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: recent, error: rErr } = await db.from('newsletter_campaigns').select('id').eq('subject', subject).gte('created_at', tenMinAgo).limit(1);
  if (rErr) throw rErr;
  if (recent?.length) throw new HttpError(409, 'This newsletter was sent in the last 10 minutes. Check Past emails before sending again.');

  const { data: subs, error } = await db.from('subscribers').select('email').eq('is_subscribed', true).limit(MAX_RECIPIENTS + 1);
  if (error) throw error;
  if (!subs?.length) throw new HttpError(400, 'There are no confirmed subscribers yet.');
  if (subs.length > MAX_RECIPIENTS) throw new HttpError(400, `More than ${MAX_RECIPIENTS} subscribers: the list must be sent in parts. Ask your developer.`);

  const { data: camp, error: cErr } = await db.from('newsletter_campaigns')
    .insert({ subject, body, sent_count: 0, recipient_count: subs.length, status: 'sending' }).select('id').single();
  if (cErr || !camp) throw cErr || new Error('campaign insert failed');

  const sent = await sendBatch(
    subs.map((s) => ({ to: s.email, subject, html: html(s.email), headers: { 'List-Unsubscribe': `<${unsubUrl(s.email)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })),
    { idempotencyPrefix: `campaign-${camp.id}` },
  );
  const status = sent === subs.length ? 'sent' : sent > 0 ? 'partial' : 'failed';
  const { error: uErr } = await db.from('newsletter_campaigns').update({ sent_count: sent, status }).eq('id', camp.id);
  if (uErr) console.error('could not record campaign result', camp.id, uErr);
  return json(200, { ok: sent > 0, sent, total: subs.length });
});
