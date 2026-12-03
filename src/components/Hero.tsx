import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, Scissors, Truck } from 'lucide-react';
import { useContent } from '../lib/content';
import { Magnetic } from './motion';

const ease = [0.22, 1, 0.36, 1] as const;
export const lines = (text: string) => text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

/** Words that run round the rotating badge. */
const BADGE = 'Print • Embroider • Deliver • ';

/**
 * First screen: a dark stage with the headline on the left and a tall model photo on the right. The photo drifts slower
 * than the page, the outlined wordmark behind slides the other way, and a rotating badge leads to custom orders.
 * Copy and photo come from Admin -> Site content -> Home.
 */
export default function Hero() {
  const kicker = useContent('hero_kicker'); const title = lines(useContent('hero_title')); const sub = useContent('hero_sub');
  const img = useContent('hero_image') || '/images/hero.webp'; const note = useContent('hero_note');
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const photoY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);
  const wordX = useTransform(scrollYProgress, [0, 1], ['0%', '-24%']);
  const tone = ['text-white', 'text-brand-500', 'outline-text'];

  return (
    <section ref={ref} className="sport-dark relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div aria-hidden className="hero-glow absolute -left-48 top-[18%] -z-10 h-[44rem] w-[44rem]" />
      <motion.p aria-hidden style={{ x: wordX }} className="outline-text-thin pointer-events-none absolute -bottom-4 left-0 -z-10 select-none whitespace-nowrap font-impact text-[26vw] font-extrabold uppercase leading-none text-white/[.09]">Be sportive Be sportive</motion.p>

      <div className="mx-auto grid w-full max-w-[90rem] items-center gap-10 px-4 pb-16 pt-10 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-8 lg:px-14 lg:pb-24 lg:pt-14">
        <motion.div style={{ y: textY }} className="relative z-10">
          <motion.p initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease }} className="kicker">{kicker}</motion.p>
          <h1 id="hero-title" className="mt-6 font-impact font-extrabold uppercase leading-[.9]" style={{ fontSize: 'clamp(3.6rem, 9.4vw, 9rem)' }}>
            {title.map((l, i) => (
              <span key={i} className="block overflow-hidden pb-[.06em]">
                <motion.span className={`block ${tone[Math.min(i, tone.length - 1)]}`} initial={{ y: '105%' }} animate={{ y: '0%' }} transition={{ duration: 1, delay: 0.12 + i * 0.12, ease }}>{l}</motion.span>
              </span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45, ease }} className="mt-7 max-w-md text-[17px] leading-[1.7] text-white/75">{sub}</motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.55, ease }} className="mt-9 flex flex-wrap gap-3">
            <Magnetic strength={0.22}><Link to="/shop" className="btn btn-primary gap-6">Shop the collection <ArrowUpRight size={16} /></Link></Magnetic>
            <Magnetic strength={0.22}><Link to="/custom-tshirts" className="btn btn-frost gap-6">Design a custom tee <ArrowUpRight size={16} /></Link></Magnetic>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.8 }} className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-[14px] font-medium text-white/70">
            <li className="inline-flex items-center gap-2.5"><Scissors size={17} className="text-brand-400" aria-hidden /> Custom orders from 30 pcs</li>
            <li className="inline-flex items-center gap-2.5"><Truck size={17} className="text-brand-400" aria-hidden /> Delivery across India</li>
          </motion.ul>
        </motion.div>

        <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
          <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-ink-600 sm:aspect-[5/6] lg:aspect-[4/5]">
            <motion.img src={img} alt="Model wearing an Aureson polo T-shirt" {...({ fetchpriority: 'high' } as Record<string, string>)} style={{ y: photoY }} initial={{ opacity: 0, scale: 1.18 }} animate={{ opacity: 1, scale: 1.08 }} transition={{ duration: 1.4, ease }}
              className="absolute inset-0 h-[112%] w-full -translate-y-[4%] object-cover object-top" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
            {note && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.9, ease }} className="absolute inset-x-4 bottom-4 flex items-center gap-4 rounded bg-white/90 px-4 py-3.5 text-[#0d0f12] backdrop-blur sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[19rem]">
                <span className="font-impact text-[2.2rem] font-extrabold leading-none text-brand-500" aria-hidden>A.</span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold text-[#0d0f12]">{note}</span><span className="mt-0.5 block text-[13px] text-[#4a4f57]">Everyday apparel. Your signature.</span></span>
              </motion.div>
            )}
          </div>
          {/* rotating badge: leads to custom orders */}
          <motion.div initial={{ opacity: 0, scale: 0.6, rotate: -40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.9, delay: 0.7, ease }} className="absolute -left-3 top-8 z-10 sm:-left-8 sm:top-12">
            <Link to="/custom-tshirts" aria-label="Custom T-shirts: print, embroider, deliver" className="group relative grid h-28 w-28 place-items-center rounded-full bg-brand-500 text-white shadow-red transition-transform duration-500 hover:scale-110 sm:h-32 sm:w-32">
              <svg viewBox="0 0 120 120" className="spin-slow absolute inset-0 h-full w-full" aria-hidden>
                <defs><path id="hero-badge-circle" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" /></defs>
                <text fill="currentColor" fontSize="12.5" fontWeight="700" textLength="280" lengthAdjust="spacing" className="font-impact uppercase"><textPath href="#hero-badge-circle">{BADGE}</textPath></text>
              </svg>
              <ArrowUpRight size={30} className="transition-transform duration-500 group-hover:rotate-45" aria-hidden />
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
