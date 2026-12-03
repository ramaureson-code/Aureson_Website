import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Mail, Phone } from 'lucide-react';
import { Brand } from './Header';
import NewsletterForm from './NewsletterForm';
import { useSite } from '../lib/content';

const COLS: { title: string; links: [string, string][] }[] = [
  { title: 'Explore', links: [['/shop', 'Shop the collection'], ['/custom-tshirts', 'Custom & bulk orders'], ['/about', 'Our story'], ['/reviews', 'Customer reviews'], ['/orders', 'Track your order']] },
  { title: 'Here to help', links: [['/contact', 'Contact us'], ['/shipping-policy', 'Shipping & delivery'], ['/returns-policy', 'Returns & exchanges'], ['/faq', 'FAQs'], ['/account', 'Your account']] },
];

/** Footer laid out like the reference site: brand, two link columns, contact, and a quiet legal row. */
export default function Footer() {
  const site = useSite();
  return (
    <footer className="mt-24 bg-cement-100 text-ink">
      <div className="mx-auto grid w-full max-w-[90rem] gap-10 px-4 pb-12 pt-16 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-14 lg:pt-20">
        <div>
          <Brand className="h-14" />
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-ink-600">Apparel for your everyday.<br />Craftsmanship for your brand.</p>
          <p className="mt-5 text-[15px] text-ink-600">{site.address}</p>
          <div className="mt-8 max-w-xs"><NewsletterForm /></div>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h3 className="text-[15px] font-semibold text-ink">{c.title}</h3>
            <ul className="mt-5 space-y-3 text-[15px] text-ink-600">
              {c.links.map(([to, label]) => <li key={to}><Link className="transition-colors hover:text-brand-500" to={to}>{label}</Link></li>)}
            </ul>
          </nav>
        ))}
        <div>
          <h3 className="text-[15px] font-semibold text-ink">Let&apos;s talk apparel</h3>
          <ul className="mt-5 space-y-3 text-[15px] text-ink-600">
            <li><a className="inline-flex items-center gap-2.5 hover:text-brand-500" href={`mailto:${site.email}`}><Mail size={15} strokeWidth={1.6} className="shrink-0" />{site.email}</a></li>
            <li><a className="inline-flex items-center gap-2.5 hover:text-brand-500" href={`tel:+${site.whatsapp}`}><Phone size={15} strokeWidth={1.6} className="shrink-0" />{site.phone}</a></li>
            <li><a className="inline-flex items-center gap-2 hover:text-brand-500" href={site.wa('Hi Aureson Apparels, I have an enquiry.')} target="_blank" rel="noreferrer">Chat on WhatsApp <ArrowUpRight size={14} /></a></li>
            {site.indiamart && <li><a className="inline-flex items-center gap-2 hover:text-brand-500" href={site.indiamart} target="_blank" rel="noreferrer">Find us on IndiaMART <ArrowUpRight size={14} /></a></li>}
            <li><a className="inline-grid h-8 w-8 place-items-center rounded border hairline hover:text-brand-500" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" aria-label={`Instagram @${site.instagram}`}><Instagram size={15} strokeWidth={1.6} /></a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-8 lg:px-14">
        <div className="flex flex-col items-center gap-3 border-t hairline py-6 text-[13px] text-ink-500 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Aureson Apparels.</p>
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link className="hover:text-ink" to="/privacy-policy">Privacy policy</Link>
            <Link className="hover:text-ink" to="/terms">Terms &amp; conditions</Link>
            <Link className="hover:text-ink" to="/cookies">Cookies</Link>
            <Link className="hover:text-ink" to="/staff-login">Staff access</Link>
          </p>
          <p>Made with purpose. Tiruppur, India.</p>
        </div>
      </div>
    </footer>
  );
}
