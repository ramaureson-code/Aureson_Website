import { useMemo } from 'react';
import { ProductRail } from './Carousels';
import { useRecent } from '../lib/recent';
import { useProducts } from '../lib/useProducts';

export default function RecentlyViewed({ excludeSlug, className = '' }: { excludeSlug?: string; className?: string }) {
  const slugs = useRecent(); const products = useProducts();
  const list = useMemo(() => (products ? slugs.filter((s) => s !== excludeSlug).map((s) => products.find((p) => p.slug === s)).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 10) : []), [slugs, products, excludeSlug]);
  if (list.length < 1) return null;
  return <section className={className}><ProductRail products={list} eyebrow="Pick up where you left off" title="Recently viewed" /></section>;
}
