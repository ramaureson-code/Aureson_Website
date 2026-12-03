import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, Building2, ChevronDown, Dumbbell, Scissors, Shirt, Store, Trophy } from 'lucide-react';
import { BannerCarousel, ReviewsMarquee, VideoCarousel } from '../components/Carousels';
import { ClipReveal, CountUp, Item, Reveal, Stagger } from '../components/motion';
import { useContent, useContentList } from '../lib/content';
import InstagramFeed from '../components/InstagramFeed';
import RecentlyViewed from '../components/RecentlyViewed';
import ProductShelf from '../components/ProductShelf';
import CategoryTiles from '../components/CategoryTiles';
import Marquee from '../components/Marquee';
import Lookbook from '../components/Lookbook';
import { useProducts } from '../lib/useProducts';
import { isNew } from '../lib/shopFilter';
import { useSeo } from '../lib/seo';
import Hero, { lines } from '../components/Hero';

export const WRAP = 'mx-auto w-full max-w-[90rem] px-4 sm:px-8 lg:px-14';
const TICKER = ['Custom printing', 'Embroidery', 'Bulk orders from 30 pcs', 'Made in Tiruppur', 'Delivery across India', 'Tees', 'Polos', 'Hoodies', 'Shorts'];
const STATS: { to?: number; text?: string; label: string }[] = [
  { to: 30, label: 'pieces is all it takes to start a custom order' },
  { to: 50, label: 'percent advance to start production' },
  { text: '2022', label: 'founded in Tiruppur, Tamil Nadu' },
  { text: 'India', label: 'wide delivery, to your door' },
];
/** One icon per service, by position (the names and descriptions are editable in Admin). */
const SERVICE_ICONS = [Shirt, Scissors, Building2, Trophy, Dumbbell, Store];
/** Steps saved by the first Admin editor used { title, text }; both shapes are read. */
const step = (x: unknown) => { const o = (x ?? {}) as Record<string, unknown>; return { t: String(o.t ?? o.title ?? ''), d: String(o.d ?? o.text ?? '') }; };

/** Headline split over lines; every line after the first is a quieter tone (red on dark, grey on light). */
export function TwoTone({ text, dark = false, className = 'display-md' }: { text: string; dark?: boolean; className?: string }) {
  const [a, ...rest] = lines(text);
  return <span className={className}><span className="block">{a}</span>{rest.length > 0 && <span className={`block ${dark ? 'text-brand-500' : 'text-ink-400'}`}>{rest.join(' ')}</span>}</span>;
}

/** Two photos that drift at different speeds as you scroll, so the pair feels layered. */
function EditCollage({ a, b }: { a: string; b: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y1 = useTransform(scrollYProgress, [0, 1], ['5%', '-5%']);
  const y2 = useTransform(scrollYProgress, [0, 1], ['14%', '-14%']);
  return (
    <div ref={ref} className="relative mx-auto aspect-[4/5] w-full max-w-[34rem] pb-10">
      <motion.div style={{ y: y1 }} className="absolute inset-0 right-[16%] overflow-hidden rounded-md">
        <ClipReveal className="h-full w-full"><img src={a} alt="Aureson polo T-shirt, worn" loading="lazy" className="h-full w-full object-cover" /></ClipReveal>
      </motion.div>
      <motion.div style={{ y: y2 }} className="absolute -bottom-4 right-0 aspect-[3/4] w-[42%] overflow-hidden rounded-md border-[6px] border-pearl shadow-lift">
        <img src={b} alt="Close-up of the collar and fabric" loading="lazy" className="h-full w-full object-cover" />
      </motion.div>
      <span aria-hidden className="absolute -left-2 top-6 rotate-[-90deg] origin-top-left font-impact text-[13px] font-bold uppercase tracking-[.4em] text-ink-500 sm:-left-6">The Aureson edit</span>
    </div>
  );
}

/** Home. Every headline, sentence and photo is editable in Admin -> Site content -> Home. */
export default function Home() {
  useSeo({});
  const editTitle = useContent('home_edit_title'); const editImg = useContent('home_edit_image'); const editImg2 = useContent('home_edit_image2');
  const brandTitle = useContent('home_brand_title'); const brandText = useContent('home_brand_text'); const brandImg = useContent('home_brand_image');
  const steps = useContentList<unknown>('home_steps').map(step).filter((s) => s.t).slice(0, 4);
  const servicesTitle = useContent('home_services_title'); const servicesText = useContent('home_services_text');
  const services = useContentList<unknown>('home_services').map(step).filter((s) => s.t).slice(0, 6);
  const featuredKicker = useContent('home_featured_kicker'); const featuredTitle = useContent('home_featured_title');
  const newKicker = useContent('home_new_kicker'); const newTitle = useContent('home_new_title');
  const faq = useContentList<{ q: string; a: string }>('faq_items').slice(0, 5);
  const products = useProducts();
  const featured = (products ?? []).filter((p) => p.is_featured).slice(0, 8);
  const fresh = (products ?? []).filter((p) => isNew(p)).slice(0, 8);

  return (
    <>
      <Hero />
      <Marquee items={TICKER} className="sport-red py-3.5 font-impact text-[1.35rem] font-bold uppercase tracking-[.12em]" />

      <CategoryTiles className={`${WRAP} py-16 sm:py-24`} />

      {/* products: featured and new arrivals (each hides itself when empty) */}
      <ProductShelf id="featured-title" className={`${WRAP} pb-16 sm:pb-24`} kicker={featuredKicker} title={<TwoTone text={featuredTitle} />} linkTo="/shop" linkLabel="Shop all" products={featured} />

      {/* custom and bulk: dark, with the process */}
      <section className="sport-dark relative overflow-hidden" aria-labelledby="brand-title">
        <div aria-hidden className="hero-glow absolute -right-40 top-10 h-[36rem] w-[36rem] opacity-70" />
        <div className={`${WRAP} relative grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-20`}>
          <div>
            <p className="kicker">Custom &amp; bulk orders</p>
            <h2 id="brand-title" className="mt-5"><TwoTone text={brandTitle} dark className="display-lg" /></h2>
            <p className="lead mt-6 max-w-xl">{brandText}</p>
            <ol className="mt-10 border-t border-white/15">
              {steps.map((s, i) => (
                <motion.li key={s.t + i} initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.7, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="group grid grid-cols-[3.2rem_1fr] items-baseline gap-4 border-b border-white/15 py-5 transition-colors hover:bg-white/[.04]">
                  <span className="font-impact text-[2.2rem] font-extrabold leading-none text-brand-500">{String(i + 1).padStart(2, '0')}</span>
                  <span><span className="block font-display text-[1.1rem] font-bold">{s.t}</span><span className="mt-1 block text-[15px] leading-relaxed text-white/65">{s.d}</span></span>
                </motion.li>
              ))}
            </ol>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/custom-tshirts" className="btn btn-primary gap-6">Design a custom tee <ArrowUpRight size={16} /></Link>
              <Link to="/bulk-enquiry" className="btn btn-frost gap-6">Request a bulk quote <ArrowUpRight size={16} /></Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[32rem] overflow-hidden rounded-md lg:max-w-none">
            <ClipReveal from="bottom" className="h-full w-full"><img src={brandImg} alt="Model wearing a custom Aureson polo" loading="lazy" className="h-full w-full object-cover object-top" /></ClipReveal>
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
            <span className="absolute bottom-5 left-5 rounded bg-brand-500 px-4 py-2.5 font-impact text-[1.25rem] font-bold uppercase tracking-wider">From 30 pieces</span>
          </div>
        </div>
      </section>

      {/* the edit: layered photos */}
      <section className={`${WRAP} grid items-center gap-14 py-16 sm:py-28 lg:grid-cols-2 lg:gap-24`} aria-labelledby="edit-title">
        <EditCollage a={editImg} b={editImg2} />
        <Reveal>
          <p className="kicker">Made in Tiruppur</p>
          <h2 id="edit-title" className="mt-5"><TwoTone text={editTitle} className="display-lg" /></h2>
          <p className="lead mt-6 max-w-md">Knitwear is what Tiruppur does best. Aureson turns it into everyday apparel you will want to wear, and into custom pieces your team will be proud of.</p>
          <Link to="/shop" className="arrow-link mt-8">Explore the collection <ArrowUpRight size={15} /></Link>
        </Reveal>
      </section>

      {/* numbers */}
      <section className="sport-red" aria-label="Aureson in numbers">
        <ul className={`${WRAP} grid grid-cols-2 gap-y-8 py-12 lg:grid-cols-4 lg:py-14`}>
          {STATS.map((s) => (
            <li key={s.label} className="px-2 lg:border-l lg:border-white/30 lg:pl-8 first:lg:border-l-0 first:lg:pl-0">
              <p className="font-impact text-[3.4rem] font-extrabold leading-none sm:text-[4.4rem]">{s.to !== undefined ? <CountUp to={s.to} /> : s.text}{s.to === 50 && '%'}</p>
              <p className="mt-2 max-w-[13rem] text-[15px] leading-snug text-white/85">{s.label}</p>
            </li>
          ))}
        </ul>
      </section>

      <Lookbook />

      <ProductShelf id="new-title" className={`${WRAP} py-16 sm:py-24`} kicker={newKicker} title={<TwoTone text={newTitle} />} linkTo="/shop?new=1" linkLabel="See all new" products={fresh} />

      {/* services preview */}
      {services.length > 0 && (
        <section className="sport-sand" aria-labelledby="services-title">
          <div className={`${WRAP} py-16 sm:py-24`}>
            <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div><p className="kicker">What we do</p><h2 id="services-title" className="mt-5"><TwoTone text={servicesTitle} className="display-lg" /></h2></div>
              <div className="max-w-md"><p className="lead">{servicesText}</p><Link to="/services" className="arrow-link mt-5">All services <ArrowUpRight size={15} /></Link></div>
            </Reveal>
            <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" gap={0.07}>
              {services.map((s, i) => {
                const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
                return (
                  <Item key={s.t + i}>
                    <Link to="/services" className="group relative block h-full overflow-hidden rounded-lg bg-white p-7 transition-colors duration-500 hover:bg-ink hover:text-white">
                      <span aria-hidden className="outline-text-thin absolute -right-2 -top-3 select-none font-impact text-[6rem] font-extrabold leading-none text-ink/15 transition-colors duration-500 group-hover:text-white/25">{String(i + 1).padStart(2, '0')}</span>
                      <Icon size={30} strokeWidth={1.5} className="relative text-brand-500" aria-hidden />
                      <h3 className="relative mt-10 font-display text-[1.15rem] font-bold">{s.t}</h3>
                      <p className="relative mt-2 text-[15px] leading-relaxed text-ink-600 transition-colors duration-500 group-hover:text-white/70">{s.d}</p>
                    </Link>
                  </Item>
                );
              })}
            </Stagger>
          </div>
        </section>
      )}

      {/* the owner's own banners, videos, reviews and Instagram posts (Admin): shown only when there are some */}
      <BannerCarousel />
      <VideoCarousel />
      <ReviewsMarquee />
      <InstagramFeed />

      {/* quick answers */}
      {faq.length > 0 && (
        <section className={`${WRAP} grid gap-10 py-16 sm:py-24 lg:grid-cols-[.8fr_1.2fr] lg:gap-20`} aria-labelledby="faq-title">
          <Reveal>
            <p className="kicker">Quick answers</p>
            <h2 id="faq-title" className="display-md mt-5">Questions,<br /><span className="text-ink-400">answered.</span></h2>
            <Link to="/faq" className="arrow-link mt-8">All FAQs <ArrowUpRight size={15} /></Link>
          </Reveal>
          <div className="border-t border-ink/15">
            {faq.map((f) => (
              <details key={f.q} className="group border-b border-ink/15">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-display text-[1.05rem] font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}<ChevronDown size={20} className="shrink-0 transition-transform duration-300 group-open:rotate-180 group-open:text-brand-500" aria-hidden />
                </summary>
                <p className="max-w-2xl pb-6 text-[16px] leading-[1.75] text-ink-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed className={`${WRAP} pb-8`} />
    </>
  );
}
