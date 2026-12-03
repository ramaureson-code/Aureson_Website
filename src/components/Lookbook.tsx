import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useContent } from '../lib/content';
import { Reveal } from './motion';

/** Different crops of the same photo, so six photos make a full wall of pictures. */
const CROPS = ['50% 8%', '50% 55%', '50% 92%'];

function Row({ photos, reverse = false, seconds }: { photos: { src: string; pos: string }[]; reverse?: boolean; seconds: number }) {
  const tiles = photos.map((p, i) => (
    <li key={i} className="group relative aspect-[3/4] w-[13rem] shrink-0 overflow-hidden rounded-md bg-ink-700 sm:w-[16.5rem]">
      <img src={p.src} alt="" loading="lazy" draggable={false} className="h-full w-full scale-[1.12] object-cover grayscale-[.35] transition-all duration-700 ease-silk group-hover:scale-[1.22] group-hover:grayscale-0" style={{ objectPosition: p.pos }} />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-30" />
    </li>
  ));
  return (
    <div aria-hidden className="marquee overflow-hidden">
      <ul className="marquee-track gap-4 pr-4" style={{ animationDuration: `${seconds}s`, animationDirection: reverse ? 'reverse' : 'normal' }}>{tiles}{tiles}</ul>
    </div>
  );
}

/** The lookbook: two rows of photos sliding in opposite directions. Photos come from the site content, so they follow what is set in Admin. */
export default function Lookbook({ className = '' }: { className?: string }) {
  const imgs = [useContent('hero_image'), useContent('home_edit_image'), useContent('home_brand_image'), useContent('about_image'), useContent('custom_image'), useContent('home_edit_image2')].filter(Boolean);
  if (imgs.length === 0) return null;
  const row = (offset: number) => imgs.map((src, i) => ({ src, pos: CROPS[(i + offset) % CROPS.length] }));
  return (
    <section className={`sport-dark relative overflow-hidden py-16 sm:py-24 ${className}`} aria-labelledby="lookbook-title">
      <Reveal className="mx-auto flex w-full max-w-[90rem] flex-col justify-between gap-6 px-4 sm:px-8 md:flex-row md:items-end lg:px-14">
        <div>
          <p className="kicker">The lookbook</p>
          <h2 id="lookbook-title" className="display-md mt-4">Made to be <span className="text-brand-500">worn.</span></h2>
        </div>
        <Link to="/shop" className="arrow-link self-start md:self-end">Shop the looks <ArrowUpRight size={15} /></Link>
      </Reveal>
      <div className="mt-12 space-y-4">
        <Row photos={row(0)} seconds={70} />
        <Row photos={row(1)} seconds={80} reverse />
      </div>
    </section>
  );
}
