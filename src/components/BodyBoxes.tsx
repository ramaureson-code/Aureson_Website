import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useContent } from '../lib/content';
import { PlaceholderShorts, PlaceholderTee } from '../lib/placeholder';
import { Item, Stagger, Tilt } from './motion';

export default function BodyBoxes() {
  const boxes = [
    { to: '/shop?body=upper', title: useContent('upper_title'), sub: useContent('upper_sub'), img: useContent('upper_image'), art: <PlaceholderTee color="Black" /> },
    { to: '/shop?body=lower', title: useContent('lower_title'), sub: useContent('lower_sub'), img: useContent('lower_image'), art: <PlaceholderShorts color="Navy" /> },
  ];
  return (
    <section className="section !pt-4">
      <div className="container-x">
        <Stagger className="grid gap-4 sm:gap-6 md:grid-cols-2">
          {boxes.map((b) => (
            <Item key={b.to}>
              <Tilt max={4}>
                <Link to={b.to} className="gloss-card group block aspect-[4/3] sm:aspect-[16/11]" aria-label={`Shop ${b.title}`}>
                  <div className="zoom-wrap absolute inset-0 bg-mint-100">
                    {b.img ? <img src={b.img} alt="" loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center p-[14%] pb-[22%]"><div className="h-full w-1/2">{b.art}</div></div>}
                  </div>
                  <span className="glare" aria-hidden />
                  <div className="absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-4 rounded-2xl bg-white/90 p-4 text-ink sm:inset-x-5 sm:bottom-5 sm:p-6">
                    <div><h3 className="font-display text-2xl font-bold sm:text-3xl">{b.title}</h3><p className="mt-1 max-w-xs text-sm text-ink-500">{b.sub}</p></div>
                    <span className="btn btn-primary !p-3.5 transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight size={20} /></span>
                  </div>
                </Link>
              </Tilt>
            </Item>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
