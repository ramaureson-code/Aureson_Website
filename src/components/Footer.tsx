import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Mail, Phone } from 'lucide-react';
import { Brand } from './Header';
import NewsletterForm from './NewsletterForm';
import { useSite } from '../lib/content';
import { Reveal } from './motion';

const COLS: { title: string; links: [string, string][] }[] = [
  { title: 'Explore', links: [['/shop', 'Shop the collection'], ['/services', 'Services'], ['/custom-tshirts', 'Custom T-shirts'], ['/bulk-enquiry', 'Bulk orders'], ['/reviews', 'Customer reviews']] },
  { title: 'Here to help', links: [['/contact', 'Contact us'], ['/orders', 'Track your order'], ['/shipping-policy', 'Shipping & delivery'], ['/returns-policy', 'Returns & exchanges'], ['/faq', 'FAQs']] },
];

/** Dark footer: a call to action, the brand and links, and a giant outlined wordmark. */
export default function Footer() {
  const site = useSite();
  return (
    <footer className="sport-dark relative overflow-hidden">
      <div aria-hidden className="hero-glow pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] opacity-60" />
      {/* call to action */}
      <div className="relative border-b border-white/10">
        <Reveal className="mx-auto flex w-full max-w-[90rem] flex-col gap-8 px-4 py-14 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-14 lg:py-20">
          <div>
            <p className="kicker">Custom &amp; bulk orders from 30 pieces</p>
            <h2 className="display-md mt-4">Got a design in mind?<br /><span className="text-brand-500">Let&apos;s make it.</span></h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/bulk-enquiry" className="btn btn-primary gap-6">Request a bulk quote <ArrowUpRight size={16} /></Link>
            <a href={site.wa('Hi Aureson Apparels, I have an enquiry.')} target="_blank" rel="noreferrer" className="btn btn-frost gap-6">Chat on WhatsApp <ArrowUpRight size={16} /></a>
          </div>
        </Reveal>
      </div>

      <div className="relative mx-auto grid w-full max-w-[90rem] gap-10 px-4 pb-12 pt-14 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-14 lg:pt-16">
        <div>
          <span className="inline-block rounded bg-white px-4 py-2.5"><Brand className="h-12" /></span>
          <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-white/70">Apparel for your everyday.<br />Craftsmanship for your brand.</p>
          <p className="mt-4 text-[15px] text-white/70">{site.address}</p>
          <div className="mt-8 max-w-xs"><NewsletterForm /></div>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h3 className="font-impact text-[1.35rem] font-bold uppercase tracking-wide text-white">{c.title}</h3>
            <ul className="mt-5 space-y-3 text-[15px] text-white/70">
              {c.links.map(([to, label]) => <li key={to}><Link className="transition-colors hover:text-white" to={to}>{label}</Link></li>)}
            </ul>
          </nav>
        ))}
        <div>
          <h3 className="font-impact text-[1.35rem] font-bold uppercase tracking-wide text-white">Let&apos;s talk apparel</h3>
          <ul className="mt-5 space-y-3 text-[15px] text-white/70">
            <li><a className="inline-flex items-center gap-2.5 hover:text-white" href={`mailto:${site.email}`}><Mail size={15} strokeWidth={1.6} className="shrink-0" />{site.email}</a></li>
            <li><a className="inline-flex items-center gap-2.5 hover:text-white" href={`tel:+${site.whatsapp}`}><Phone size={15} strokeWidth={1.6} className="shrink-0" />{site.phone}</a></li>
            {site.indiamart && <li><a className="inline-flex items-center gap-2 hover:text-white" href={site.indiamart} target="_blank" rel="noreferrer">Find us on IndiaMART <ArrowUpRight size={14} /></a></li>}
            <li><a className="inline-grid h-10 w-10 place-items-center rounded border border-white/25 transition-colors hover:border-white hover:bg-white hover:text-ink" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" aria-label={`Instagram @${site.instagram}`}><Instagram size={16} strokeWidth={1.6} /></a></li>
          </ul>
        </div>
      </div>

      {/* giant wordmark */}
      <p aria-hidden className="outline-text-thin pointer-events-none select-none px-4 text-center font-impact text-[24vw] font-extrabold uppercase leading-[.78] tracking-tight text-white/20 sm:text-[21vw]">Aureson</p>

      <div className="relative mx-auto w-full max-w-[90rem] px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col items-center gap-3 border-t border-white/10 py-6 text-[13px] text-white/55 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Aureson Apparels.</p>
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link className="hover:text-white" to="/privacy-policy">Privacy policy</Link>
            <Link className="hover:text-white" to="/terms">Terms &amp; conditions</Link>
            <Link className="hover:text-white" to="/cookies">Cookies</Link>
            <Link className="hover:text-white" to="/staff-login">Staff access</Link>
          </p>
          <p>Be sportive. Made in Tiruppur, India.</p>
        </div>
      </div>
    </footer>
  );
}
