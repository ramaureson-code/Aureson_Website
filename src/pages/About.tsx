import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { PageHero } from '../components/ui';
import Lookbook from '../components/Lookbook';
import { lines } from '../components/Hero';
import { Reveal, Tilt, fadeUp, stagger } from '../components/motion';
import { useContent } from '../lib/content';

/** The founder photo drifts slightly against the scroll and tilts with the pointer (mouse only). */
function FounderPhoto({ name, img, initials }: { name: string; img: string; initials: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [28, -28]);
  return (
    <div ref={ref} className="mx-auto w-44 sm:w-52 md:w-60">
      <motion.div style={{ y }}>
        <Tilt max={6}>
          <div className="relative aspect-square overflow-hidden rounded-full bg-cement-300">
            {img
              ? <img src={img} alt={name} className="h-full w-full object-cover" style={{ objectPosition: '50% 30%' }} loading="lazy" />
              : <div aria-hidden="true" className="grid h-full w-full place-items-center font-display text-5xl font-bold text-ink-600">{initials}</div>}
            <span aria-hidden="true" className="founder-sheen pointer-events-none absolute inset-0 rounded-full" />
          </div>
        </Tilt>
      </motion.div>
    </div>
  );
}

export default function About() {
  const c = { title: useContent('about_title'), intro: useContent('about_intro'), p1: useContent('about_p1'), p2: useContent('about_p2'), p3: useContent('about_p3'), img: useContent('about_image'), h2: useContent('about_h2'), bandTitle: useContent('about_band_title'), bandText: useContent('about_band_text') };
  const f = {
    title: useContent('founder_title'), name: useContent('founder_name').trim(), role: useContent('founder_role'), img: useContent('founder_image'),
    points: useContent('founder_points').split('\n').map((s) => s.trim()).filter(Boolean),
  };
  const initials = f.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <>
      <PageHero eyebrow="About us" title={c.title}>{c.intro}</PageHero>
      <div className="container-x grid items-center gap-10 pb-14 sm:pb-20 lg:grid-cols-[1fr_1fr] lg:gap-24">
        <Reveal>
          <div className="photo-zoom aspect-[4/5] overflow-hidden rounded-lg bg-cement-400 sm:aspect-[1/1.03]">
            <img src={c.img} alt="Aureson Polo T-shirt worn by a model" className="h-full w-full object-cover object-top" loading="lazy" />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="kicker">This is Aureson</p>
          <h2 className="display-md mt-5">{lines(c.h2).map((l) => <span key={l} className="block">{l}</span>)}</h2>
          <div className="mt-8 space-y-5 text-[15px] leading-[1.9] text-ink-600"><p>{c.p1}</p><p>{c.p2}</p><p>{c.p3}</p></div>
          <Link to="/custom-tshirts" className="btn btn-primary mt-9 gap-8">Let&apos;s create together <ArrowUpRight size={16} /></Link>
        </Reveal>
      </div>
      {f.name && (
        <section aria-labelledby="founder-heading" className="container-x py-8 sm:py-12">
          <Reveal>
            <div className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-12">
              <FounderPhoto name={f.name} img={f.img} initials={initials} />
              <div className="text-center md:text-left">
                <p className="eyebrow">{f.title}</p>
                <h2 id="founder-heading" className="h-display mt-2 text-3xl sm:text-4xl"><span className="founder-shimmer">{f.name}</span></h2>
                <motion.span aria-hidden="true" className="mx-auto mt-4 block h-0.5 w-16 origin-left rounded-full bg-brand-500 md:mx-0" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
                {f.role && <motion.p className="mt-2 font-semibold" initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.2 }}><span className="founder-shimmer text-brand-500">{f.role}</span></motion.p>}
                {f.points.length > 0 && (
                  <motion.ul className="mt-6 space-y-3 text-left leading-relaxed text-ink-600" variants={stagger(0.08)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}>
                    {f.points.map((p, i) => (
                      <motion.li key={i} variants={fadeUp} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /><span>{p}</span></motion.li>
                    ))}
                  </motion.ul>
                )}
              </div>
            </div>
          </Reveal>
        </section>
      )}
      <Lookbook className="mt-10 sm:mt-16" />
      <section className="mt-6 bg-pearl-200 sm:mt-10" aria-labelledby="about-band">
        <Reveal className="container-x grid gap-8 py-16 sm:py-20 lg:grid-cols-2 lg:gap-24">
          <div><p className="micro-caps text-ink-600">From idea to apparel</p><h2 id="about-band" className="mt-7 font-display text-[1.9rem] font-medium leading-tight tracking-tight text-ink sm:text-[2.2rem]">{lines(c.bandTitle).map((l) => <span key={l} className="block">{l}</span>)}</h2></div>
          <div className="max-w-md"><p className="text-[15px] leading-[1.9] text-ink-600">{c.bandText}</p><Link to="/contact" className="arrow-link mt-6">Talk to our team <ArrowUpRight size={15} /></Link></div>
        </Reveal>
      </section>
    </>
  );
}
