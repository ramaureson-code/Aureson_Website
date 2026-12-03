import { useState } from 'react';
import { useContent } from '../lib/content';

/** Newsletter sign-up (double opt-in through the `subscribe` function), sized for the footer. */
export default function NewsletterForm() {
  const title = useContent('newsletter_title'); const sub = useContent('newsletter_sub');
  const [email, setEmail] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const hp = String(new FormData(e.currentTarget).get('website') || ''); setBusy(true); setMsg(null);
    try {
      const res = await fetch('/.netlify/functions/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, website: hp, source: 'footer' }) });
      const j = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) setMsg({ ok: false, t: j.error || 'Could not subscribe.' }); else { setMsg({ ok: true, t: j.message || 'Check your inbox to confirm.' }); setEmail(''); }
    } catch { setMsg({ ok: false, t: 'Network error. Please try again.' }); } finally { setBusy(false); }
  };
  return (
    <div>
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-[14px] text-ink-500">{sub}</p>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <input type="email" required maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" aria-label="Email address" className="field !py-2.5 !text-[15px]" />
        <button disabled={busy} className="btn btn-dark btn-sm shrink-0">{busy ? '…' : 'Join'}</button>
      </form>
      <p role="status" className={`mt-2 min-h-[1.25rem] text-xs ${msg?.ok ? 'text-emerald-700' : 'text-brand-700'}`}>{msg?.t}</p>
    </div>
  );
}
