import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useContent } from '../lib/content';

const ease = [0.22, 1, 0.36, 1] as const;
export const lines = (text: string) => text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

/**
 * First screen, as on the reference site: a sage-grey panel with the headline beside a portrait photo (laptops), or the
 * photo behind the text (phones). Copy and photo come from Admin -> Site content -> Home.
 */
export default function Hero() {
  const kicker = useContent('hero_kicker'); const title = lines(useContent('hero_title')); const sub = useContent('hero_sub');
  const img = useContent('hero_image') || '/images/hero.webp'; const note = useContent('hero_note');
  return (
    <section className="relative mx-auto w-full max-w-[90rem] lg:px-[1.375rem]" aria-labelledby="hero-title">
      <div className="relative isolate flex min-h-[38rem] overflow-hidden bg-cement-400 sm:min-h-[42rem] lg:min-h-[45.6rem]">
        {/* photo: right part on laptops, full background on phones */}
        <motion.img src={img} alt="Model wearing an Aureson Polo T-shirt" {...({ fetchpriority: 'high' } as Record<string, string>)} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease }}
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[60%_top] lg:left-auto lg:right-0 lg:w-[53.5%] lg:object-top" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-cement-400/95 via-cement-400/60 to-transparent lg:hidden" />

        <div className="flex w-full flex-col px-6 pb-8 pt-10 sm:px-10 lg:w-[54%] lg:px-[5.25rem] lg:pb-10 lg:pt-[5.5rem]">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="kicker kicker-ink kicker-dot">{kicker}</motion.p>
          <h1 id="hero-title" className="display-xl mt-7 lg:mt-10 lg:whitespace-nowrap">
            {title.map((l, i) => (
              <motion.span key={i} className="block" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.1 + i * 0.1, ease }}>{l}</motion.span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3, ease }} className="mt-6 max-w-[20rem] text-[16px] leading-[1.85] text-ink-600 sm:max-w-sm lg:mt-9">{sub}</motion.p>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.4, ease }} className="mt-7 flex flex-wrap gap-3">
            <Link to="/shop" className="btn btn-primary gap-8">Explore products <ArrowUpRight size={16} /></Link>
            <Link to="/bulk-enquiry" className="btn btn-frost gap-8">Request bulk quote <ArrowUpRight size={16} /></Link>
          </motion.div>
          <div className="micro-caps mt-auto hidden gap-14 pt-12 text-ink-600 lg:flex" aria-hidden>
            <span>Ready to wear. Ready to personalise.</span><span>01 — Aureson essentials</span>
          </div>
        </div>

        {/* vertical caption on the photo's right edge */}
        <span aria-hidden className="vertical-caption absolute right-4 top-[45%] text-white/80 lg:right-6 lg:top-16 lg:text-ink/50">The art of everyday apparel</span>

        {/* frosted caption card */}
        {note && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.6, ease }}
            className="frost absolute bottom-6 left-6 right-6 flex items-center gap-5 px-4 py-4 sm:left-auto sm:w-[19.5rem] lg:bottom-9 lg:right-9">
            <span className="font-display text-[2rem] font-medium leading-none text-brand-500" aria-hidden>A.</span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium text-ink-700">{note}</span><span className="mt-1 block text-[12px] text-ink-600">Everyday apparel. Your signature.</span></span>
            <Link to="/shop" aria-label="Explore products" className="text-ink-700 transition-transform hover:-translate-y-0.5 hover:translate-x-0.5"><ArrowUpRight size={16} /></Link>
          </motion.div>
        )}
      </div>
    </section>
  );
}
