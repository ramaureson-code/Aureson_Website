import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchCategories } from '../lib/api';
import { useProducts } from '../lib/useProducts';
import type { Category } from '../lib/types';
import { PlaceholderShorts, PlaceholderTee } from '../lib/placeholder';
import { Reveal } from './motion';

/** Photos exist for the polo ranges only; every other tile is a bold typographic one, so nothing looks unfinished. */
const PHOTO: Record<string, { src: string; pos: string }> = {
  polos: { src: '/images/edit-polo.webp', pos: '50% 18%' },
  'dryfit-polos': { src: '/images/about.webp', pos: '50% 20%' },
};
const TONES = [
  { bg: '#0d0f12', fg: '#ffffff', art: 'Red' },
  { bg: '#e5232d', fg: '#ffffff', art: 'Black' },
  { bg: '#ebe7de', fg: '#0d0f12', art: 'Navy' },
  { bg: '#262a31', fg: '#ffffff', art: 'White' },
];

/** "Shop by category": a swipeable row of tall tiles. Categories without any products are left out while there are enough others. */
export default function CategoryTiles({ className = '' }: { className?: string }) {
  const [cats, setCats] = useState<Category[]>([]);
  const products = useProducts();
  const rail = useRef<HTMLUListElement>(null);
  const drag = useRef({ down: false, x: 0, left: 0, moved: false });
  useEffect(() => { fetchCategories().then(setCats).catch(() => setCats([])); }, []);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products ?? []) { const s = p.categories?.slug; if (s) m.set(s, (m.get(s) ?? 0) + 1); }
    return m;
  }, [products]);
  const list = useMemo(() => {
    if (products === null) return cats;
    const stocked = cats.filter((c) => (counts.get(c.slug) ?? 0) > 0);
    return stocked.length >= 4 ? stocked : cats;
  }, [cats, counts, products]);

  if (list.length === 0) return null;
  const by = (d: number) => rail.current?.scrollBy({ left: d * Math.max(300, (rail.current?.clientWidth ?? 600) * 0.8), behavior: 'smooth' });
  return (
    <section className={className} aria-labelledby="cat-title">
      <Reveal className="flex items-end justify-between gap-6">
        <div><p className="kicker">Shop by category</p><h2 id="cat-title" className="display-md mt-4">Find your fit</h2></div>
        <div className="hidden items-center gap-2 sm:flex">
          <button onClick={() => by(-1)} aria-label="Scroll categories left" className="grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-ink transition-colors hover:bg-ink hover:text-white"><ChevronLeft size={20} /></button>
          <button onClick={() => by(1)} aria-label="Scroll categories right" className="grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-ink transition-colors hover:bg-ink hover:text-white"><ChevronRight size={20} /></button>
        </div>
      </Reveal>
      <ul ref={rail} className="no-scrollbar -mx-4 mt-10 flex snap-x snap-proximity scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:scroll-px-0 lg:px-0"
        onPointerDown={(e) => { if (e.pointerType !== 'mouse') return; drag.current = { down: true, x: e.clientX, left: rail.current!.scrollLeft, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d.down) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 5) d.moved = true; rail.current!.scrollLeft = d.left - dx; }}
        onPointerUp={() => { drag.current.down = false; }} onPointerLeave={() => { drag.current.down = false; }}
        onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; } }}>
        {list.map((c, i) => {
          const photo = PHOTO[c.slug]; const tone = TONES[i % TONES.length]; const n = counts.get(c.slug) ?? 0;
          const Art = c.body_part === 'lower' ? PlaceholderShorts : PlaceholderTee;
          return (
            <li key={c.id} className="w-[15.5rem] shrink-0 snap-start sm:w-[17.5rem]">
              <Link to={`/shop?cat=${encodeURIComponent(c.slug)}`} draggable={false} className="group relative block aspect-[3/4] overflow-hidden rounded-lg" style={{ background: photo ? '#2a2d33' : tone.bg, color: photo ? '#fff' : tone.fg }}>
                {photo ? (
                  <>
                    <img src={photo.src} alt="" draggable={false} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-silk group-hover:scale-110" style={{ objectPosition: photo.pos }} />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                  </>
                ) : (
                  <>
                    <span aria-hidden className="outline-text pointer-events-none absolute -left-1 top-4 max-w-full select-none overflow-hidden whitespace-nowrap font-impact text-[5.6rem] font-extrabold uppercase leading-[.85] opacity-30">{c.name.split(' ')[0]}</span>
                    <div className="absolute inset-x-7 bottom-[27%] top-[24%] transition-transform duration-700 ease-silk group-hover:-rotate-3 group-hover:scale-110"><Art color={tone.art} label="" /></div>
                  </>
                )}
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <p className="font-impact text-[1.9rem] font-extrabold uppercase leading-none">{c.name}</p>
                    {n > 0 && <p className="mt-1.5 text-[13px] opacity-80">{n} {n === 1 ? 'style' : 'styles'}</p>}
                  </div>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-500 group-hover:-rotate-45"><ArrowUpRight size={18} aria-hidden /></span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
