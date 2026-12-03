import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useSeo } from '../lib/seo';

/** A bold 404 that still leads somewhere useful. */
export default function NotFound() {
  useSeo({ title: 'Page not found', noindex: true });
  return (
    <section className="sport-dark relative isolate grid min-h-[70vh] place-items-center overflow-hidden px-4 py-20 text-center">
      <div aria-hidden className="hero-glow absolute left-1/2 top-1/2 -z-10 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2 opacity-70" />
      <div>
        <p aria-hidden className="outline-text select-none font-impact font-extrabold leading-[.8] text-white/70" style={{ fontSize: 'clamp(9rem, 30vw, 22rem)' }}>404</p>
        <h1 className="display-md -mt-2">This page <span className="text-brand-500">went missing.</span></h1>
        <p className="lead mx-auto mt-5 max-w-md">The address may be old or mistyped. The shop and your orders are one tap away.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn btn-primary gap-6">Back to home <ArrowUpRight size={16} /></Link>
          <Link to="/shop" className="btn btn-frost gap-6">Shop the collection <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    </section>
  );
}
