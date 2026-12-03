import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import EnquiryForm, { type EnquiryDefaults } from '../components/EnquiryForm';
import TeeDesigner, { type TeeDesign } from '../components/TeeDesigner';
import Marquee from '../components/Marquee';
import { lines } from '../components/Hero';
import { Reveal } from '../components/motion';
import { useContent, useContentList, useSite } from '../lib/content';
import { useSeo } from '../lib/seo';
import { WRAP } from './Home';

const ease = [0.22, 1, 0.36, 1] as const;
const step = (x: unknown) => { const o = (x ?? {}) as Record<string, unknown>; return { t: String(o.t ?? o.title ?? ''), d: String(o.d ?? o.text ?? '') }; };
/** The printing and embroidery methods offered in the enquiry form. */
const METHODS = ['Screen printing', 'DTF / digital printing', 'Sublimation', 'Embroidery', 'Heat transfer'];

/** Custom T-shirts: a dark hero, a live designer, the four steps, and the enquiry form (which the designer fills in). */
export default function CustomTshirts() {
  useSeo({ title: 'Custom T-shirts', description: 'Design custom T-shirts with your name, number and logo. Printing and embroidery from 30 pieces, made in Tiruppur.', path: '/custom-tshirts' });
  const site = useSite();
  const title = useContent('custom_title'); const sub = useContent('custom_sub'); const img = useContent('custom_image');
  const steps = useContentList<unknown>('home_steps').map(step).filter((s) => s.t).slice(0, 4);
  const [preset, setPreset] = useState<{ key: number; defaults: EnquiryDefaults }>({ key: 0, defaults: {} });
  const tone = ['text-white', 'text-brand-500'];

  const useDesign = (d: TeeDesign) => {
    const parts = [d.text && `"${d.text}"`, d.number && `number ${d.number}`].filter(Boolean).join(' and ');
    const notes = `From the design preview on the website: ${d.color} shirt, ${d.placement.toLowerCase()} print${parts ? ` of ${parts}` : ''}, in ${d.textColor.toLowerCase()}.${d.logo ? ' Logo attached.' : ''}`;
    setPreset((p) => ({ key: p.key + 1, defaults: { color: d.color, placement: d.placement, notes, files: d.logo ? [d.logo] : [] } }));
    window.setTimeout(() => document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  return (
    <>
      {/* hero */}
      <section className="sport-dark relative isolate overflow-hidden" aria-labelledby="custom-title">
        <div aria-hidden className="hero-glow absolute -left-40 top-10 -z-10 h-[38rem] w-[38rem] opacity-80" />
        <div className={`${WRAP} grid items-center gap-10 pb-14 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_.9fr] lg:gap-14 lg:pb-20 lg:pt-20`}>
          <div>
            <motion.p initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease }} className="kicker">Custom apparel · Bulk orders</motion.p>
            <h1 id="custom-title" className="mt-6 font-impact font-extrabold uppercase leading-[.9]" style={{ fontSize: 'clamp(3.4rem, 8.6vw, 8rem)' }}>
              {lines(title).map((l, i) => (
                <span key={i} className="block overflow-hidden pb-[.06em]"><motion.span className={`block ${tone[Math.min(i, 1)]}`} initial={{ y: '105%' }} animate={{ y: '0%' }} transition={{ duration: 1, delay: 0.1 + i * 0.12, ease }}>{l}</motion.span></span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.4, ease }} className="lead mt-7 max-w-xl">{sub}</motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.5, ease }} className="mt-9 flex flex-wrap gap-3">
              <a href="#designer" className="btn btn-primary gap-6">Design yours now <ArrowUpRight size={16} /></a>
              <a href={site.wa('Hi Aureson Apparels, I want to make custom T-shirts.')} target="_blank" rel="noreferrer" className="btn btn-frost gap-6">Chat on WhatsApp <ArrowUpRight size={16} /></a>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease }} className="relative mx-auto aspect-[4/5] w-full max-w-[28rem] overflow-hidden rounded-md lg:max-w-none">
            <img src={img} alt="Model wearing a polo ready for custom branding" {...({ fetchpriority: 'high' } as Record<string, string>)} className="h-full w-full object-cover object-top" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
            <span className="absolute bottom-5 left-5 rounded bg-brand-500 px-4 py-2.5 font-impact text-[1.25rem] font-bold uppercase tracking-wider">Minimum order: 30 pieces</span>
          </motion.div>
        </div>
      </section>
      <Marquee items={METHODS} className="sport-red py-3.5 font-impact text-[1.35rem] font-bold uppercase tracking-[.12em]" />

      {/* designer */}
      <section id="designer" className="sport-sand scroll-mt-24" aria-labelledby="designer-title">
        <div className={`${WRAP} py-16 sm:py-24`}>
          <Reveal className="mb-12 max-w-2xl">
            <p className="kicker">Design preview</p>
            <h2 id="designer-title" className="display-md mt-4">See it before<br /><span className="text-ink-400">we make it.</span></h2>
            <p className="lead mt-5">Choose a colour, add your name, number and logo, and pick where it goes. One click sends your choices to the enquiry form.</p>
          </Reveal>
          <TeeDesigner onUse={useDesign} />
        </div>
      </section>

      {/* steps */}
      {steps.length > 0 && (
        <section className="sport-dark relative overflow-hidden" aria-labelledby="custom-how">
          <div className={`${WRAP} py-16 sm:py-24`}>
            <Reveal><p className="kicker">From idea to doorstep</p><h2 id="custom-how" className="display-md mt-4">Simple steps,<br /><span className="text-brand-500">no surprises.</span></h2></Reveal>
            <ol className={`relative mt-14 grid gap-10 ${steps.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} lg:gap-6`}>
              <motion.span aria-hidden initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease }} className="absolute left-0 right-0 top-[1.55rem] hidden h-px origin-left bg-white/25 lg:block" />
              {steps.map((s, i) => (
                <motion.li key={s.t + i} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.8, delay: i * 0.12, ease }} className="relative">
                  <span className="relative grid h-[3.1rem] w-[3.1rem] place-items-center rounded-full bg-brand-500 font-impact text-[1.6rem] font-extrabold leading-none">{i + 1}</span>
                  <h3 className="mt-6 font-display text-[1.2rem] font-bold">{s.t}</h3>
                  <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-white/65">{s.d}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* the enquiry */}
      <section id="enquiry" className={`${WRAP} scroll-mt-24 py-16 sm:py-24`} aria-labelledby="enquiry-title">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="kicker">Tell us what you have in mind</p><h2 id="enquiry-title" className="display-md mt-4">Small details.<br /><span className="text-ink-400">Big possibilities.</span></h2></div>
          <p className="text-[15px] leading-relaxed text-ink-600 sm:text-right">Minimum order: 30 pieces.<br />Every custom order begins with a quotation. <Link to="/services" className="border-b-2 border-brand-500 font-semibold hover:text-brand-500">See our services</Link></p>
        </Reveal>
        <Reveal className="mt-10"><EnquiryForm key={preset.key} kind="custom" title="Custom T-shirt enquiry" defaults={preset.defaults} /></Reveal>
      </section>
    </>
  );
}
