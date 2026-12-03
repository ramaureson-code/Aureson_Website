import { adminClient, clientIp, endpoint, hashKey, HttpError, isEmail, json, normalizePhone, rateLimit, readJson, requireUser, str } from './_lib';
import { esc, layout, salesEmail, sendMail } from './_mail';

const FILE_PATH = /^incoming\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;
const PER_PHONE_PER_HOUR = 5;
const PER_IP_PER_HOUR = 20;   // generous: mobile networks put many customers behind one address

/**
 * Public endpoint for custom / bulk / contact enquiries.
 * Always saved to the database (Admin -> Enquiries). If the customer chose the email channel, sales@ gets an email
 * (and the customer an acknowledgement) through Resend. WhatsApp is opened in the browser from the customer's own phone.
 */
export const handler = endpoint({ name: 'submit-enquiry', methods: ['POST'], failMessage: 'Could not send your enquiry. Please try WhatsApp.' }, async (event) => {
  const b = readJson(event);
  if (b.website) return json(200, { ok: true });                 // honeypot: pretend success
  const type = ['custom', 'bulk', 'contact'].includes(b.type) ? (b.type as string) : null;
  const name = str(b.name, 120); const phone = normalizePhone(b.phone); const email = str(b.email, 160).toLowerCase();
  if (!type || name.length < 2 || phone.replace('+', '').length < 7) throw new HttpError(400, 'Please enter your name and phone number.');
  if (email && !isEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  const qty = b.quantity ? Math.floor(Number(b.quantity)) : null;
  if (qty !== null && (!Number.isFinite(qty) || qty < 1 || qty > 1000000)) throw new HttpError(400, 'Enter a valid quantity.');
  const details: Record<string, string> = {};
  if (b.details && typeof b.details === 'object') for (const [k, v] of Object.entries(b.details).slice(0, 12)) details[str(k, 40)] = str(v, 200);
  const channels: string[] = Array.isArray(b.channels) ? b.channels.filter((c: unknown) => typeof c === 'string') : [];

  const db = adminClient();
  const tooMany = 'Too many enquiries from this number. Please WhatsApp us instead.';
  if (!(await rateLimit(db, `enquiry:ip:${hashKey(clientIp(event))}`, PER_IP_PER_HOUR, 3600))) throw new HttpError(429, tooMany);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error: cErr } = await db.from('enquiries').select('id', { count: 'exact', head: true }).eq('phone', phone).gte('created_at', since);
  if (cErr) throw cErr;
  if ((count ?? 0) >= PER_PHONE_PER_HOUR) throw new HttpError(429, tooMany);

  // Only files this site handed out an upload URL for, in the last day, and not attached to another enquiry.
  const requested: string[] = Array.isArray(b.file_paths) ? [...new Set<string>(b.file_paths.filter((p: unknown) => typeof p === 'string' && FILE_PATH.test(p)))].slice(0, 5) : [];
  let files: string[] = [];
  if (requested.length) {
    const { data: known, error: kErr } = await db.from('enquiry_uploads').select('path')
      .in('path', requested).is('enquiry_id', null).gt('created_at', new Date(Date.now() - 86_400_000).toISOString());
    if (kErr) throw kErr;
    const ok = new Set((known ?? []).map((k) => k.path as string));
    files = requested.filter((p) => ok.has(p));
  }

  const user = await requireUser(db, event.headers); // optional
  const row = { type, name, phone, email: email || null, company: str(b.company, 160) || null, quantity: qty, details, message: str(b.message, 4000) || null, file_paths: files, user_id: user?.id ?? null };
  const { data: saved, error } = await db.from('enquiries').insert(row).select('id').single();
  if (error || !saved) throw error || new Error('insert failed');
  if (files.length) {
    const { error: fErr } = await db.from('enquiry_uploads').update({ enquiry_id: saved.id }).in('path', files).is('enquiry_id', null);
    if (fErr) console.error('could not attach enquiry files', saved.id, fErr);
  }

  let emailed = false;
  if (channels.includes('email')) {
    const dl = Object.entries(details).map(([k, v]) => `<tr><td style="padding:3px 12px 3px 0;color:#58616b">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
    const summary = `<table style="font-size:14px"><tr><td style="color:#58616b;padding-right:12px">Name</td><td>${esc(name)}</td></tr><tr><td style="color:#58616b">Phone</td><td>${esc(phone)}</td></tr><tr><td style="color:#58616b">Email</td><td>${esc(email || '-')}</td></tr>${row.company ? `<tr><td style="color:#58616b">Company</td><td>${esc(row.company)}</td></tr>` : ''}${qty ? `<tr><td style="color:#58616b">Quantity</td><td>${qty}</td></tr>` : ''}${dl}</table>${row.message ? `<p style="white-space:pre-wrap;background:#f3f5f8;padding:12px;border-radius:10px">${esc(row.message)}</p>` : ''}${files.length ? `<p>${files.length} design file(s) attached. Open them in Admin &rarr; Enquiries.</p>` : ''}`;
    emailed = await sendMail({ to: salesEmail(), subject: `New ${type} enquiry from ${name}`, html: layout(`New ${type} enquiry`, summary), replyTo: email || undefined });
    if (email) await sendMail({ to: email, subject: 'We received your enquiry', html: layout('Thanks, we have your enquiry', `<p>Hi ${esc(name)}, our team will send your quotation on WhatsApp (${esc(phone)}) shortly.</p>${summary}`), replyTo: salesEmail() });
  }
  return json(200, { ok: true, id: saved.id, emailed, files: files.length });
});
