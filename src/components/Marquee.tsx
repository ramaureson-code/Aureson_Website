import { Star } from 'lucide-react';

/** A ticker that scrolls sideways for ever. Decorative (the same facts are in the page), so it is hidden from screen readers. */
export default function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const row = items.map((t, i) => (
    <span key={i} className="flex items-center gap-7 px-4">
      <span>{t}</span><Star size={14} className="shrink-0 fill-current" aria-hidden />
    </span>
  ));
  return (
    <div aria-hidden className={`marquee overflow-hidden whitespace-nowrap ${className}`}>
      <div className="marquee-track">{row}{row}{row}{row}</div>
    </div>
  );
}
