import { motion } from 'framer-motion';
import { Layers, Scissors, Tags, Truck } from 'lucide-react';
import EnquiryForm from '../components/EnquiryForm';
import { Item, Reveal, Stagger } from '../components/motion';
import { WRAP } from './Home';
import { useSeo } from '../lib/seo';

const ease = [0.22, 1, 0.36, 1] as const;
/** Plain facts from the client's own FAQ and About text. */
const POINTS = [
  { Icon: Layers, t: 'From 30 pieces', d: 'Bulk and custom orders start at 30 pcs.' },
  { Icon: Tags, t: 'Better pricing with volume', d: 'Discounts and offers depend on the quantity.' },
  { Icon: Scissors, t: 'Printing and embroidery', d: 'Your logo, names and numbers, on cotton, polyester, dry-fit or blended fabric.' },
  { Icon: Truck, t: 'Delivered across India', d: 'Made in Tiruppur and shipped to your door.' },
];

/** Bulk orders: a dark intro with the four things buyers want to know, then the enquiry form. */
export default function BulkEnquiry() {
  useSeo({ title: 'Bulk orders', description: 'Bulk T-shirts, gym wear and uniforms with custom printing and embroidery. Share your requirement and we will send a quotation.', path: '/bulk-enquiry' });
  return (
    <>
      <section className="sport-dark relative isolate overflow-hidden" aria-labelledby="bulk-title">
        <div aria-hidden className="hero-glow absolute -right-32 -top-24 -z-10 h-[38rem] w-[38rem] opacity-80" />
        <div className={`${WRAP} pb-14 pt-12 sm:pt-16 lg:pb-20 lg:pt-20`}>
          <motion.p initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease }} className="kicker">Bulk orders</motion.p>
          <h1 id="bulk-title" className="mt-6 font-impact font-extrabold uppercase leading-[.9]" style={{ fontSize: 'clamp(3.2rem, 8vw, 7.4rem)' }}>
            <span className="block overflow-hidden pb-[.06em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: '0%' }} transition={{ duration: 1, delay: 0.1, ease }}>Volume orders,</motion.span></span>
            <span className="block overflow-hidden pb-[.06em]"><motion.span className="block text-brand-500" initial={{ y: '105%' }} animate={{ y: '0%' }} transition={{ duration: 1, delay: 0.22, ease }}>better pricing.</motion.span></span>
          </h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.4, ease }} className="lead mt-7 max-w-2xl">For companies, schools, sports teams and resellers. Share your requirement below. It is emailed straight to our sales team and we will reply with a quotation.</motion.p>
          <Stagger className="mt-12 grid gap-px overflow-hidden rounded-lg bg-white/15 sm:grid-cols-2 lg:grid-cols-4" gap={0.08}>
            {POINTS.map(({ Icon, t, d }) => (
              <Item key={t}>
                <div className="h-full bg-ink p-6 transition-colors duration-300 hover:bg-ink-700">
                  <Icon size={26} strokeWidth={1.5} className="text-brand-500" aria-hidden />
                  <h2 className="mt-5 !font-display !text-[1.05rem] !font-bold !normal-case !leading-snug">{t}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/65">{d}</p>
                </div>
              </Item>
            ))}
          </Stagger>
        </div>
      </section>
      <div className={`${WRAP} py-14 sm:py-20`}>
        <Reveal className="mb-8"><p className="kicker">Your requirement</p><h2 className="display-md mt-4">Tell us what you need.</h2></Reveal>
        <Reveal><EnquiryForm kind="bulk" title="Bulk enquiry" /></Reveal>
      </div>
    </>
  );
}
