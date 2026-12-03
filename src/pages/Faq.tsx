import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { PageHero } from '../components/ui';
import { useContentList, useSite } from '../lib/content';
import { useSeo } from '../lib/seo';

/** FAQs: type to filter, tap a question to open it. */
export default function Faq() {
  useSeo({ title: 'FAQs', description: 'Minimum order, custom printing, fabrics, shipping, returns and tracking: answers to what buyers ask first.' });
  const site = useSite();
  const items = useContentList<{ q: string; a: string }>('faq_items');
  const [open, setOpen] = useState<number | null>(0);
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.map((it, i) => ({ ...it, i })).filter((it) => !t || it.q.toLowerCase().includes(t) || it.a.toLowerCase().includes(t));
  }, [items, q]);
  return (
    <>
      <PageHero eyebrow="FAQs" title="Questions, answered">Order sizes, printing, fabrics, shipping and returns. Can&apos;t find it? Ask us on WhatsApp.</PageHero>
      <div className="container-x grid gap-10 pb-16 pt-10 lg:grid-cols-[1.4fr_.6fr] lg:gap-20 lg:pt-14">
        <div>
          <div className="relative">
            <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the questions…" aria-label="Search the questions" className="field !pl-12" />
          </div>
          <p className="mt-3 text-[14px] text-ink-500" aria-live="polite">{q ? `${shown.length} ${shown.length === 1 ? 'answer' : 'answers'} for “${q}”` : `${items.length} questions`}</p>
          <div className="mt-4 border-t border-ink/15">
            {shown.map(({ q: question, a, i }) => (
              <div key={`${i}-${question}`} className="border-b border-ink/15">
                <h2 className="!font-display !text-base !normal-case !leading-snug">
                  <button className="flex w-full items-center justify-between gap-6 py-5 text-left font-display text-[1.05rem] font-bold" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}>
                    {question}
                    <motion.span animate={{ rotate: open === i ? 45 : 0 }} transition={{ duration: 0.25 }} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors ${open === i ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink/25'}`}><Plus size={18} /></motion.span>
                  </button>
                </h2>
                <AnimatePresence initial={false}>
                  {open === i && <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden"><p className="max-w-2xl pb-6 text-[16px] leading-[1.75] text-ink-600">{a}</p></motion.div>}
                </AnimatePresence>
              </div>
            ))}
            {shown.length === 0 && <p className="py-10 text-ink-500">Nothing matches. Try another word, or ask us directly.</p>}
          </div>
        </div>
        <aside className="h-fit rounded-lg bg-ink p-7 text-white lg:sticky lg:top-28">
          <p className="kicker">Still unsure?</p>
          <h2 className="mt-4 font-impact text-[2.4rem] font-extrabold uppercase leading-[.95]">Ask a real person.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">We reply on WhatsApp and phone.</p>
          <a href={site.wa('Hi Aureson Apparels, I have a question.')} target="_blank" rel="noreferrer" className="btn btn-primary mt-6 w-full gap-6">Chat on WhatsApp <ArrowUpRight size={16} /></a>
          <Link to="/contact" className="btn btn-frost mt-3 w-full gap-6">Contact us <ArrowUpRight size={16} /></Link>
        </aside>
      </div>
    </>
  );
}
