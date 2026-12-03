import { Link } from 'react-router-dom';
import { ArrowUpRight, Building2, Dumbbell, Layers, Package, PenTool, Scissors, Shirt, Store, Trophy } from 'lucide-react';
import { BannerCarousel, ReviewsMarquee, VideoCarousel } from '../components/Carousels';
import { Item, Reveal, Stagger } from '../components/motion';
import { useContent, useContentList } from '../lib/content';
import InstagramFeed from '../components/InstagramFeed';
import RecentlyViewed from '../components/RecentlyViewed';
import { useSeo } from '../lib/seo';
import Hero, { lines } from '../components/Hero';
import ProductShelf from '../components/ProductShelf';
import { useProducts } from '../lib/useProducts';
import { isNew } from '../lib/shopFilter';

export const WRAP = 'mx-auto w-full max-w-[90rem] px-4 sm:px-8 lg:px-[5.375rem]';
const FEATURES = [[Scissors, 'Quality knitted garments'], [PenTool, 'Printing & embroidery'], [Layers, 'Custom orders from 30 pieces'], [Package, 'Delivering across India']] as const;
const TAGS = ['Corporate & teams', 'Schools & events', 'Brands & resellers'];
/** One icon per service, by position (the names and descriptions are editable in Admin). */
const SERVICE_ICONS = [Shirt, Scissors, Building2, Trophy, Dumbbell, Store];
/** Steps saved by the first Admin editor used { title, text }; both shapes are read. */
const step = (x: unknown) => { const o = (x ?? {}) as Record<string, unknown>; return { t: String(o.t ?? o.title ?? ''), d: String(o.d ?? o.text ?? '') }; };

/** Two-line headline, second line in a quieter grey, as on the reference site. */
function TwoTone({ text, className = 'display-md' }: { text: string; className?: string }) {
  const [a, ...rest] = lines(text);
  return <span className={className}><span className="block">{a}</span>{rest.length > 0 && <span className="block text-ink-500">{rest.join(' ')}</span>}</span>;
}

/** Home, laid out like aureson.netlify.app. Every headline, sentence and photo is editable in Admin -> Site content -> Home. */
export default function Home() {
  useSeo({});
  const editTitle = useContent('home_edit_title'); const editImg = useContent('home_edit_image'); const editImg2 = useContent('home_edit_image2');
  const brandTitle = useContent('home_brand_title'); const brandText = useContent('home_brand_text'); const brandImg = useContent('home_brand_image');
  const steps = useContentList<unknown>('home_steps').map(step).filter((s) => s.t).slice(0, 4);
  const storyTitle = useContent('home_story_title'); const storyText = useContent('home_story_text');
  const servicesTitle = useContent('home_services_title'); const servicesText = useContent('home_services_text');
  const services = useContentList<unknown>('home_services').map(step).filter((s) => s.t).slice(0, 9);
  const featuredKicker = useContent('home_featured_kicker'); const featuredTitle = useContent('home_featured_title');
  const newKicker = useContent('home_new_kicker'); const newTitle = useContent('home_new_title');
  const products = useProducts();
  const featured = (products ?? []).filter((p) => p.is_featured).slice(0, 8);
  const fresh = (products ?? []).filter((p) => isNew(p)).slice(0, 8);
  const audience = useContent('home_services_audience').split(',').map((s) => s.trim()).filter(Boolean);
  return (
    <>
      <Hero />

      {/* feature strip */}
      <section aria-label="Why Aureson" className="border-b hairline">
        <ul className={`${WRAP} grid grid-cols-2 gap-y-4 py-5 lg:grid-cols-4 lg:py-6`}>
          {FEATURES.map(([Icon, label], i) => (
            <li key={label} className={`flex items-center gap-3 text-[14px] text-ink-600 lg:justify-center ${i > 0 ? 'lg:border-l lg:border-cement-300' : ''}`}><Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-500" aria-hidden />{label}</li>
          ))}
        </ul>
      </section>

      {/* the Aureson edit */}
      <section className={`${WRAP} py-16 sm:py-24`} aria-labelledby="edit-title">
        <Reveal className="grid items-end gap-6 lg:grid-cols-[1fr_auto_auto] lg:gap-16">
          <div><p className="kicker">The Aureson edit</p><h2 id="edit-title" className="mt-4"><TwoTone text={editTitle} /></h2></div>
          <p className="text-[15px] leading-relaxed text-ink-600">Discover the everyday essential.<br />Make it unmistakably yours.</p>
          <Link to="/shop" className="arrow-link self-end justify-self-start lg:justify-self-end">Explore the collection <ArrowUpRight size={15} /></Link>
        </Reveal>
        <Stagger className="mt-10 grid gap-5 lg:grid-cols-[1.25fr_1fr]" gap={0.1}>
          <Item>
            <Link to="/shop?cat=polos" className="group photo-zoom relative block aspect-[4/5] overflow-hidden rounded-lg bg-cement-400 sm:aspect-[6/5] lg:aspect-auto lg:h-[36.25rem]">
              <img src={editImg} alt="Aureson Polo T-shirt" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/5 to-transparent" />
              <span className="absolute bottom-7 left-7 right-20 text-white">
                <span className="kicker block !text-white/85 !text-[12px]">The everyday essential</span>
                <span className="mt-2 block font-display text-[2.1rem] font-medium leading-tight tracking-tight">Polo, perfected.</span>
                <span className="mt-3 inline-flex items-center gap-3 text-[14px] font-medium">Explore Polo T-shirts <ArrowUpRight size={14} /></span>
              </span>
              <span aria-hidden className="absolute bottom-7 right-7 grid h-10 w-10 place-items-center rounded-full border border-white/50 bg-white/10 text-white backdrop-blur-sm transition-transform group-hover:-translate-y-0.5"><ArrowUpRight size={16} /></span>
            </Link>
          </Item>
          <div className="grid gap-5 lg:grid-rows-[1fr_auto]">
            <Item>
              <Link to="/custom-tshirts" className="group photo-zoom relative block aspect-[4/3] overflow-hidden rounded-lg bg-cement-400 lg:aspect-auto lg:h-[24.75rem]">
                <img src={editImg2} alt="Close-up of an Aureson Polo collar and knitted fabric" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/45 to-transparent" />
                <span className="absolute bottom-7 left-7 right-7 text-white">
                  <span className="kicker block !text-white/85 !text-[12px]">Details that make a difference</span>
                  <span className="mt-2 block font-display text-[1.75rem] font-medium leading-tight tracking-tight">Made for your brand.</span>
                  <span className="mt-3 inline-flex items-center gap-3 text-[14px] font-medium">Customise with us <ArrowUpRight size={14} /></span>
                </span>
              </Link>
            </Item>
            <Item>
              <Link to="/custom-tshirts" className="group relative block rounded-lg bg-cement-200 p-7 transition-colors hover:bg-pearl-200">
                <span className="micro-caps block text-ink-500">From fabric to finish</span>
                <span className="mt-4 block max-w-xs font-display text-[1.375rem] font-normal leading-snug tracking-tight text-ink-700">Your colours. Your logo.<br />Your kind of apparel.</span>
                <ArrowUpRight size={16} className="absolute bottom-7 right-7 text-ink-600 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Item>
          </div>
        </Stagger>
      </section>

      {/* products: featured and new arrivals (each hides itself when empty) */}
      <ProductShelf id="featured-title" className={`${WRAP} pb-16 sm:pb-20`} kicker={featuredKicker} title={<TwoTone text={featuredTitle} />} linkTo="/shop" linkLabel="Shop all" products={featured} />
      <ProductShelf id="new-title" className={`${WRAP} pb-16 sm:pb-20`} kicker={newKicker} title={<TwoTone text={newTitle} />} linkTo="/shop?new=1" linkLabel="See all new" products={fresh} />

      {/* custom apparel */}
      <section className="mx-auto w-full max-w-[90rem] lg:px-[1.375rem]" aria-labelledby="brand-title">
        <div className="grid overflow-hidden lg:grid-cols-2 lg:rounded-sm">
          <Reveal className="bg-cement-200 px-6 py-14 sm:px-10 lg:px-[5.25rem] lg:py-20">
            <p className="micro-caps text-ink-600">Custom apparel, without the compromise</p>
            <h2 id="brand-title" className="display-lg mt-6">{lines(brandTitle).map((l) => <span key={l} className="block">{l}</span>)}</h2>
            <p className="mt-6 max-w-sm text-[15px] leading-[1.85] text-ink-600">{brandText}</p>
            <ul className="mt-6 flex flex-wrap gap-2">{TAGS.map((t) => <li key={t} className="tag-box">{t}</li>)}</ul>
            <Link to="/custom-tshirts" className="btn btn-primary mt-8 gap-8">Let&apos;s create something <ArrowUpRight size={16} /></Link>
            <p className="mt-4 text-[13px] text-ink-500">Minimum custom order: 30 pieces</p>
          </Reveal>
          <div className="photo-zoom relative min-h-[24rem] bg-cement-400 lg:min-h-0">
            <img src={brandImg} alt="Aureson Polo T-shirt ready for customization" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
            <div className="frost absolute bottom-6 left-6 right-6 flex items-center gap-5 px-5 py-5 lg:bottom-8 lg:left-8 lg:right-8">
              <Scissors size={18} strokeWidth={1.5} className="shrink-0 text-ink-700" aria-hidden />
              <span className="text-[14px] leading-snug text-ink-700"><span className="block text-[13px] text-ink-600">From your idea</span>to your everyday.</span>
            </div>
          </div>
        </div>
      </section>

      {/* what we do: the services section */}
      {services.length > 0 && (
        <section id="services" className={`${WRAP} scroll-mt-28 pb-4 pt-16 sm:pt-24`} aria-labelledby="services-title">
          <Reveal className="grid items-end gap-6 lg:grid-cols-[1fr_auto_auto] lg:gap-16">
            <div><p className="kicker">What we do</p><h2 id="services-title" className="mt-4"><TwoTone text={servicesTitle} /></h2></div>
            <p className="max-w-xs text-[15px] leading-relaxed text-ink-600">{servicesText}</p>
            <Link to="/bulk-enquiry" className="arrow-link self-end justify-self-start lg:justify-self-end">Request a bulk quote <ArrowUpRight size={15} /></Link>
          </Reveal>
          <Stagger className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-14" gap={0.07}>
            {services.map((s, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
              return (
                <Item key={s.t + i}>
                  <article className="border-t hairline pt-7">
                    <Icon size={22} strokeWidth={1.5} className="text-brand-500" aria-hidden />
                    <h3 className="mt-6 font-display text-[1.1rem] font-semibold tracking-tight text-ink">{s.t}</h3>
                    <p className="mt-3 max-w-xs text-[14px] leading-[1.85] text-ink-500">{s.d}</p>
                  </article>
                </Item>
              );
            })}
          </Stagger>
          {audience.length > 0 && (
            <Reveal className="mt-12 flex flex-wrap items-center gap-2 text-[14px] text-ink-500">
              <span className="mr-2">We work with</span>
              {audience.map((a) => <span key={a} className="tag-box">{a}</span>)}
            </Reveal>
          )}
        </section>
      )}

      {/* made personal, made simple */}
      {steps.length > 0 && (
        <section className={`${WRAP} py-16 sm:py-24`} aria-labelledby="process-title">
          <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="kicker">Your idea. Our expertise.</p><h2 id="process-title" className="display-md mt-4"><span className="block">Made personal.</span><span className="block">Made simple.</span></h2></div>
            <p className="text-[15px] leading-relaxed text-ink-600 lg:text-right">A thoughtful process.<br />A result that feels like you.</p>
          </Reveal>
          <Stagger className={`mt-12 grid gap-10 sm:grid-cols-2 ${steps.length >= 3 ? 'lg:grid-cols-3' : ''} lg:gap-14`} gap={0.1}>
            {steps.map((s, i) => (
              <Item key={s.t + i}>
                <div className="border-t hairline pt-8">
                  <p className="text-[14px] font-medium text-brand-500">{String(i + 1).padStart(2, '0')}</p>
                  <h3 className="mt-6 font-display text-[1.1rem] font-semibold tracking-tight text-ink">{s.t}</h3>
                  <p className="mt-3 max-w-xs text-[14px] leading-[1.85] text-ink-500">{s.d}</p>
                </div>
              </Item>
            ))}
          </Stagger>
        </section>
      )}

      {/* the owner's own banners, videos, reviews and Instagram posts (Admin): shown only when there are some */}
      <BannerCarousel />
      <VideoCarousel />
      <ReviewsMarquee />
      <InstagramFeed />

      {/* story band */}
      <section className="mt-8 bg-pearl-200" aria-labelledby="story-title">
        <Reveal className={`${WRAP} grid gap-8 py-16 sm:py-20 lg:grid-cols-2 lg:gap-24`}>
          <div className="lg:pl-4"><p className="micro-caps text-ink-600">Rooted in Tiruppur. Crafted with purpose.</p><h2 id="story-title" className="mt-7 font-display text-[1.9rem] font-medium leading-tight tracking-tight text-ink sm:text-[2.2rem]">{lines(storyTitle).map((l) => <span key={l} className="block">{l}</span>)}</h2></div>
          <div className="max-w-md">
            <p className="text-[15px] leading-[1.9] text-ink-600">{storyText}</p>
            <Link to="/about" className="arrow-link mt-6">Meet Aureson <ArrowUpRight size={15} /></Link>
          </div>
        </Reveal>
      </section>

      <RecentlyViewed className={`${WRAP} pt-16`} />
    </>
  );
}
