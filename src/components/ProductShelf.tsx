import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Product } from '../lib/types';
import ProductCard from './ProductCard';
import { Reveal } from './motion';

/**
 * A row of products on the home page. Four across on desktop; on phones and tablets a swipeable row that snaps card by card.
 * Nothing is rendered when there are no products, so an empty shop never leaves a hollow heading.
 */
export default function ProductShelf({ id, kicker, title, linkTo, linkLabel, products, className = '' }: {
  id: string; kicker: string; title: ReactNode; linkTo: string; linkLabel: string; products: Product[]; className?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section className={className} aria-labelledby={id}>
      <Reveal className="flex items-end justify-between gap-6">
        <div><p className="kicker">{kicker}</p><h2 id={id} className="mt-4">{title}</h2></div>
        <Link to={linkTo} className="arrow-link shrink-0 self-end">{linkLabel} <ArrowUpRight size={15} /></Link>
      </Reveal>
      <ul className="no-scrollbar -mx-4 mt-10 flex snap-x snap-proximity scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0 lg:[&>li:nth-child(n+5)]:hidden">
        {products.map((p) => <li key={p.id} className="w-[68%] shrink-0 snap-start sm:w-[42%] lg:w-auto"><ProductCard p={p} /></li>)}
      </ul>
    </section>
  );
}
