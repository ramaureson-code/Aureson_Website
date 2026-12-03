import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import type { Product } from '../lib/types';
import { inr } from '../lib/format';
import { swatch } from '../lib/colors';
import { PlaceholderShorts, PlaceholderTee } from '../lib/placeholder';
import WishlistButton from './Wishlist';
import QuickView from './QuickView';
import { effectivePercent } from '../../shared/pricing';
import { displayPrice, isNew, totalStock } from '../lib/shopFilter';

const LOW_STOCK = 10;
const MAX_DOTS = 5;

/** What to say about availability. Only the exceptions are shown, so a normal in-stock card stays clean. */
export function availability(p: Product): { text: string; tone: 'info' | 'warn' | 'out' } | null {
  if (p.made_to_order) return { text: 'Made to order', tone: 'info' };
  const n = totalStock(p);
  if ((p.product_variants ?? []).length === 0 || n <= 0) return { text: 'Sold out', tone: 'out' };
  if (n <= LOW_STOCK) return { text: `Only ${n} left`, tone: 'warn' };
  return null;
}

/**
 * Shop card: photo first (or a clean drawing until the photo is uploaded), a second photo on hover when there is one,
 * colour dots, save-to-wishlist, and a Quick view that adds to cart without leaving the page.
 */
export default function ProductCard({ p }: { p: Product }) {
  const colors = [...new Set((p.product_variants ?? []).map((v) => v.color))];
  const pct = effectivePercent(p, 1);
  const price = displayPrice(p);
  const strike = pct > 0 ? Number(p.price) : p.mrp && p.mrp > price ? Number(p.mrp) : null;
  const Art = p.categories?.body_part === 'lower' ? PlaceholderShorts : PlaceholderTee;
  const photo = p.image_urls[0]; const photo2 = p.image_urls[1];
  const av = availability(p);
  const spec = [p.fabric, p.gsm ? `${p.gsm} GSM` : null].filter(Boolean).join(' · ');
  const [tint, setTint] = useState<string | null>(null);          // previews a colour on the drawing while a dot is hovered
  const [qv, setQv] = useState(false); const [qvMounted, setQvMounted] = useState(false);
  const href = `/product/${p.slug}`;
  const openQuick = () => { setQvMounted(true); setQv(true); };

  return (
    <div className="scroll-rise h-full">
      <div className="gloss-card group relative flex h-full flex-col overflow-hidden">
        <div className="relative">
          <div className="zoom-wrap relative aspect-[4/5] bg-cement-200">
            <Link to={href} aria-label={p.name} tabIndex={-1} className="relative block h-full w-full">
              {photo ? (
                <>
                  <img src={photo} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  {photo2 && <img src={photo2} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none" />}
                </>
              ) : (
                <div className="relative grid h-full place-items-center bg-gradient-to-b from-cement-100 to-cement-200 p-9">
                  <span aria-hidden className="absolute bottom-[13%] left-1/2 h-4 w-3/5 -translate-x-1/2 rounded-[50%] bg-ink/10 blur-md" />
                  <div className="relative h-full w-full transition-colors"><Art color={tint ?? colors[0] ?? 'Red'} label={p.name} /></div>
                </div>
              )}
            </Link>
          </div>

          {/* corner badges: sale, new, availability */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
            {pct > 0 && <span className="chip btn-primary !text-white">-{Math.round(pct)}%</span>}
            {isNew(p) && <span className="chip bg-white/95 text-ink shadow-gloss">New</span>}
            {av && <span className={`chip shadow-gloss ${av.tone === 'out' ? 'bg-ink text-white' : av.tone === 'warn' ? 'bg-white/95 text-brand-600' : 'bg-white/95 text-ink'}`}>{av.text}</span>}
          </div>
          <WishlistButton productId={p.id} name={p.name} className="absolute right-3 top-3 z-20" />

          {/* quick view: a pill that slides up on hover or keyboard focus; on touch screens, where there is no hover, a small round button that is always there */}
          <button type="button" onClick={openQuick} aria-label={`Quick view ${p.name}`}
            className="absolute inset-x-3 bottom-3 z-20 inline-flex translate-y-2 items-center justify-center gap-2 rounded-full bg-white/95 px-4 py-2.5 text-[14px] font-semibold text-ink opacity-0 shadow-gloss backdrop-blur transition duration-300 hover:bg-white focus-visible:translate-y-0 focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none [@media(hover:none)]:inset-x-auto [@media(hover:none)]:right-3 [@media(hover:none)]:h-10 [@media(hover:none)]:w-10 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:px-0 [@media(hover:none)]:py-0 [@media(hover:none)]:opacity-100">
            <Eye size={16} aria-hidden /> <span className="[@media(hover:none)]:sr-only">Quick view</span>
          </button>
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {p.categories?.name && <p className="text-[13px] font-medium text-brand-600">{p.categories.name}</p>}
          <h3 className="mt-1 line-clamp-2 font-display text-[16px] font-semibold leading-snug"><Link to={href} className="hover:text-brand-600">{p.name}</Link></h3>
          {spec && <p className="mt-1 truncate text-[13px] text-ink-500">{spec}</p>}
          <p className="mt-2.5">
            <span className="font-display text-lg font-bold tabular-nums">{inr(price)}</span>
            {strike && <span className="ml-2 text-[13px] text-ink-400 line-through">{inr(strike)}</span>}
          </p>
          {(p.bulk_tiers?.length ?? 0) > 0 && <p className="mt-1.5 text-[13px] font-medium text-emerald-700">Bulk: {p.bulk_tiers[0].min_qty}+ pcs save {p.bulk_tiers[0].percent}%</p>}
          {colors.length > 0 && (
            <div className="mt-auto flex items-center gap-1.5 pt-3" onMouseLeave={() => setTint(null)}>
              {colors.slice(0, MAX_DOTS).map((c) => (
                <Link key={c} to={`${href}?color=${encodeURIComponent(c)}`} title={c} aria-label={`${p.name} in ${c}`}
                  onMouseEnter={() => setTint(c)} onFocus={() => setTint(c)} onBlur={() => setTint(null)}
                  className="h-[1.1rem] w-[1.1rem] rounded-full border border-ink/15 shadow-gloss transition-transform duration-200 hover:scale-125 focus-visible:scale-125"
                  style={{ background: `linear-gradient(145deg, rgba(255,255,255,.35), transparent 60%), ${swatch(c)}` }} />
              ))}
              {colors.length > MAX_DOTS && <span className="ml-0.5 text-[13px] text-ink-500">+{colors.length - MAX_DOTS}</span>}
            </div>
          )}
        </div>
      </div>
      {/* in the page root, so the card's scroll-in animation can never become the popup's containing block */}
      {qvMounted && createPortal(<QuickView p={p} open={qv} onClose={() => setQv(false)} />, document.body)}
    </div>
  );
}
