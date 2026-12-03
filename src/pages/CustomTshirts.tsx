import { ArrowUpRight } from 'lucide-react';
import EnquiryForm from '../components/EnquiryForm';
import { lines } from '../components/Hero';
import { Reveal } from '../components/motion';
import { useContent } from '../lib/content';

const TAGS = ['Printing', 'Embroidery', 'Custom fabrics'];

/** Custom T-shirts, like the reference site: a hero panel with a photo, then the enquiry form. */
export default function CustomTshirts() {
  const title = useContent('custom_title'); const sub = useContent('custom_sub'); const img = useContent('custom_image');
  const [a, ...rest] = lines(title);
  return (
    <>
      <section className="mx-auto w-full max-w-[90rem] lg:px-[1.375rem]" aria-labelledby="custom-title">
        <div className="grid overflow-hidden lg:grid-cols-2">
          <div className="bg-cement-300 px-6 py-14 sm:px-10 lg:px-[5.25rem] lg:py-24">
            <p className="micro-caps text-ink-600">Custom apparel · Bulk orders</p>
            <h1 id="custom-title" className="display-lg mt-8"><span className="block">{a}</span>{rest.length > 0 && <span className="block text-ink-500">{rest.join(' ')}</span>}</h1>
            <p className="mt-6 max-w-sm text-[15px] leading-[1.85] text-ink-600">{sub}</p>
            <ul className="mt-6 flex flex-wrap gap-2">{TAGS.map((t) => <li key={t} className="tag-box">{t}</li>)}</ul>
            <a href="#enquiry" className="btn btn-primary mt-8 gap-8">Start your project <ArrowUpRight size={16} /></a>
          </div>
          <div className="photo-zoom relative min-h-[22rem] bg-cement-400 lg:min-h-[34rem]">
            <img src={img} alt="Aureson Polo ready for custom branding" {...({ fetchpriority: 'high' } as Record<string, string>)} className="absolute inset-0 h-full w-full object-cover object-top" />
          </div>
        </div>
      </section>

      <section id="enquiry" className="container-x scroll-mt-32 py-14 sm:py-20" aria-labelledby="enquiry-title">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="kicker">Tell us what you have in mind</p><h2 id="enquiry-title" className="display-md mt-4"><span className="block">Small details.</span><span className="block">Big possibilities.</span></h2></div>
          <p className="text-[15px] leading-relaxed text-ink-600 sm:text-right">Minimum order: 30 pieces.<br />Every custom order begins with a quotation.</p>
        </Reveal>
        <Reveal className="mt-10"><EnquiryForm kind="custom" title="Custom T-shirt enquiry" /></Reveal>
      </section>
    </>
  );
}
