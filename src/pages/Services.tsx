import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Building2, Dumbbell, Layers, Palette, Ruler, Scissors, Shirt, Store, Trophy } from 'lucide-react';
import { Item, Reveal, Stagger } from '../components/motion';
import Marquee from '../components/Marquee';
import { TwoTone, WRAP } from './Home';
import { lines } from '../components/Hero';
import { useContent, useContentList } from '../lib/content';
import { useSeo } from '../lib/seo';

const ease = [0.22, 1, 0.36, 1] as const;
/** One icon per service, by position (names and descriptions are editable in Admin -> Site content -> Home). */
const ICONS = [Shirt, Scissors, Building2, Trophy, Dumbbell, Store];
const step = (x: unknown) => { const o = (x ?? {}) as Record<string, unknown>; return { t: String(o.t ?? o.title ?? ''), d: String(o.d ?? o.text ?? '') }; };
/** Plain facts from the client's own FAQ: nothing here is invented. */
const FACTS: { icon: typeof Layers; k: string; v: string }[] = [
  { icon: Layers, k: 'Minimum order', v: 'Custom and bulk orders start from 30 pcs. Ready-stock items can be bought in smaller quantities from the shop.' },
  { icon: Shirt, k: 'Fabrics and weight', v: 'Cotton, polyester, dry-fit and blended fabrics, from 140 to 400 GSM.' },
  { icon: Palette, k: 'Colours', v: '30+ colours to choose from.' },
  { icon: Scissors, k: 'Printing and embroidery', v: 'All kinds of printing and embroidery, with your logo, names and numbers.' },
  { icon: Ruler, k: 'Sizes and placement', v: 'Send a size split and say where the print goes. We confirm it in your quotation and preview.' },
  { icon: Store, k: 'Ready to wear', v: 'Everyday tees, polos, hoodies and shorts to order online, delivered across India.' },
];
const TICKER = ['Custom T-shirts', 'Embroidery', 'Corporate apparel', 'Teams and schools', 'Sportswear', 'Ready stock'];

/** Services: what Aureson makes, who it makes it for, how an order works, and the facts a buyer asks about first. */
export default function Services() {
  useSeo({ title: 'Services', description: 'Custom T-shirts, embroidery, corporate and team apparel, sportswear and ready-stock clothing, made in Tiruppur and delivered across India.', path: '/services' });
  const title = useContent('home_services_title'); const text = useContent('home_services_text');
  const img = useContent('custom_image') || '/images/custom-hero.webp';
  const services = useContentList<unknown>('home_services').map(step).filter((s) => s.t);
  const steps = useContentList<unknown>('home_steps').map(step).filter((s) => s.t).slice(0, 4);
  const audience = useContent('home_services_audience').split(',').map((s) => s.trim()).filter(Boolean);
  const tone = ['text-white', 'text-brand-500'];

  return (
    <>
      {/* hero */}
      <section className="sport-dark relative isolate overflow-hidden" aria-labelledby="services-hero">
        <div aria-hidden className="hero-glow absolute -left-40 top-10 -z-10 h-[38rem] w-[38rem] opacity-80" />
        <div className={`${WRAP} grid items-center gap-10 pb-14 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_.9fr] lg:gap-14 lg:pb-20 lg:pt-20`}>
          <div>
            <motion.p initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease }} className="kicker">What we do</motion.p>
            <h1 id="services-hero" className="mt-6 font-impact font-extrabold uppercase leading-[.9]" style={{ fontSize: 'clamp(3.4rem, 8.6vw, 8rem)' }}>
              {lines(title).map((l, i) => (
                <span key={i} className="block overflow-hidden pb-[.06em]">
                  <motion.span className={`block ${tone[Math.min(i, 1)]}`} initial={{ y: '105%' }} animate={{ y: '0%' }} transition={{ duration: 1, delay: 0.1 + i * 0.12, ease }}>{l}</motion.span>
                </span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.4, ease }} className="lead mt-7 max-w-xl">{text}</motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.5, ease }} className="mt-9 flex flex-wrap gap-3">
              <Link to="/bulk-enquiry" className="btn btn-primary gap-6">Request a bulk quote <ArrowUpRight size={16} /></Link>
              <Link to="/custom-tshirts" className="btn btn-frost gap-6">Design a custom tee <ArrowUpRight size={16} /></Link>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease }} className="relative mx-auto aspect-[4/5] w-full max-w-[28rem] overflow-hidden rounded-md lg:max-w-none">
            <img src={img} alt="Model wearing a custom Aureson polo" {...({ fetchpriority: 'high' } as Record<string, string>)} className="h-full w-full object-cover object-top" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
            <span className="absolute bottom-5 left-5 rounded bg-brand-500 px-4 py-2.5 font-impact text-[1.25rem] font-bold uppercase tracking-wider">From 30 pieces</span>
          </motion.div>
        </div>
      </section>
      <Marquee items={TICKER} className="sport-red py-3.5 font-impact text-[1.35rem] font-bold uppercase tracking-[.12em]" />

      {/* the services */}
      <section className={`${WRAP} py-16 sm:py-24`} aria-labelledby="what-title">
        <Reveal><p className="kicker">Our services</p><h2 id="what-title" className="display-md mt-4">Everything from one sketch<br /><span className="text-ink-400">to a full order.</span></h2></Reveal>
        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" gap={0.07}>
          {services.map((s, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <Item key={s.t + i}>
                <article className="group relative h-full overflow-hidden rounded-lg border border-ink/10 bg-white p-8 transition-all duration-500 hover:-translate-y-1.5 hover:bg-ink hover:text-white hover:shadow-lift">
                  <span aria-hidden className="outline-text-thin absolute -right-2 -top-4 select-none font-impact text-[7rem] font-extrabold leading-none text-ink/15 transition-colors duration-500 group-hover:text-white/25">{String(i + 1).padStart(2, '0')}</span>
                  <span className="relative grid h-14 w-14 place-items-center rounded-full bg-brand-500 text-white transition-transform duration-500 group-hover:rotate-[-12deg] group-hover:scale-110"><Icon size={26} strokeWidth={1.5} aria-hidden /></span>
                  <h3 className="relative mt-12 font-display text-[1.25rem] font-bold">{s.t}</h3>
                  <p className="relative mt-3 text-[16px] leading-relaxed text-ink-600 transition-colors duration-500 group-hover:text-white/75">{s.d}</p>
                </article>
              </Item>
            );
          })}
        </Stagger>
      </section>

      {/* who we work with */}
      {audience.length > 0 && (
        <section className="sport-sand" aria-labelledby="who-title">
          <div className={`${WRAP} py-16 sm:py-20`}>
            <Reveal><p className="kicker">Who we work with</p><h2 id="who-title" className="display-md mt-4">Made for people<br /><span className="text-ink-400">who wear it together.</span></h2></Reveal>
            <Stagger className="mt-10 flex flex-wrap gap-3" gap={0.05}>
              {audience.map((a) => <Item key={a}><span className="inline-block rounded-full border-[1.5px] border-ink px-6 py-3 font-impact text-[1.5rem] font-bold uppercase tracking-wide transition-colors duration-300 hover:bg-ink hover:text-white">{a}</span></Item>)}
            </Stagger>
          </div>
        </section>
      )}

      {/* how an order works */}
      {steps.length > 0 && (
        <section className="sport-dark relative overflow-hidden" aria-labelledby="how-title">
          <div className={`${WRAP} py-16 sm:py-24`}>
            <Reveal><p className="kicker">How an order works</p><h2 id="how-title" className="display-md mt-4">Simple from the<br /><span className="text-brand-500">first message.</span></h2></Reveal>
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

      {/* facts */}
      <section className={`${WRAP} py-16 sm:py-24`} aria-labelledby="facts-title">
        <Reveal><p className="kicker">Good to know</p><h2 id="facts-title" className="display-md mt-4">The details buyers<br /><span className="text-ink-400">ask about first.</span></h2></Reveal>
        <Stagger className="mt-12 grid gap-x-10 gap-y-2 sm:grid-cols-2" gap={0.06}>
          {FACTS.map((f) => (
            <Item key={f.k}>
              <div className="flex gap-5 border-t border-ink/15 py-6">
                <f.icon size={26} strokeWidth={1.5} className="mt-0.5 shrink-0 text-brand-500" aria-hidden />
                <div><h3 className="font-display text-[1.1rem] font-bold">{f.k}</h3><p className="mt-1.5 text-[16px] leading-relaxed text-ink-600">{f.v}</p></div>
              </div>
            </Item>
          ))}
        </Stagger>
      </section>
    </>
  );
}
