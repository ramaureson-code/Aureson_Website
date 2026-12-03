import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { PageHero } from '../components/ui';
import EnquiryForm from '../components/EnquiryForm';
import { Item, Reveal, Stagger } from '../components/motion';
import { useSite } from '../lib/content';
import { useSeo } from '../lib/seo';

/** Contact: three big ways to reach us, then the address, Instagram and a message form. */
export default function Contact() {
  useSeo({ title: 'Contact', description: 'Message, call or email Aureson Apparels in Tiruppur. For custom and bulk orders, request a quote.' });
  const site = useSite();
  const tiles = [
    { Icon: MessageCircle, label: 'WhatsApp', value: 'Chat with us', href: site.wa('Hi Aureson Apparels!'), tone: 'bg-brand-500 text-white hover:bg-brand-600', ext: true },
    { Icon: Phone, label: 'Call us', value: site.phone, href: `tel:+${site.whatsapp}`, tone: 'bg-ink text-white hover:bg-ink-700', ext: false },
    { Icon: Mail, label: 'Email us', value: site.email, href: `mailto:${site.email}`, tone: 'bg-white text-ink hover:bg-cement-100 border border-ink/10', ext: false },
  ];
  const rows = [
    { Icon: Instagram, label: 'Follow us', value: `@${site.instagram}`, href: `https://instagram.com/${site.instagram}` },
    { Icon: MapPin, label: 'Based in', value: site.address, href: '' },
  ];
  return (
    <>
      <PageHero eyebrow="Let's talk apparel" title="Good things start with hello.">A question, an idea or a whole new collection. We&apos;re here for it.</PageHero>
      <div className="container-x pb-16 pt-10 lg:pb-24 lg:pt-14">
        <Stagger className="grid gap-4 md:grid-cols-3" gap={0.08}>
          {tiles.map(({ Icon, label, value, href, tone, ext }) => (
            <Item key={label}>
              <a href={href} target={ext ? '_blank' : undefined} rel="noreferrer" className={`group flex h-full items-center gap-5 rounded-lg p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift ${tone}`}>
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/15"><Icon size={26} strokeWidth={1.6} aria-hidden /></span>
                <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold uppercase tracking-[.16em] opacity-75">{label}</span><span className="mt-1 block break-words font-display text-[1.02rem] font-bold">{value.split('@').join('@\u200b')}</span></span>
                <ArrowUpRight size={20} className="shrink-0 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden />
              </a>
            </Item>
          ))}
        </Stagger>

        <div className="mt-14 grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal>
            <h2 className="display-md">Let&apos;s make<br /><span className="text-brand-500">it happen.</span></h2>
            <p className="lead mt-5 max-w-md">Connect with us for product questions, order support or your next custom apparel project.</p>
            <ul className="mt-8 border-t border-ink/15">
              {rows.map(({ Icon, label, value, href }) => {
                const inner = (<>
                  <Icon size={19} strokeWidth={1.5} className="mt-1 shrink-0 text-brand-500" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold uppercase tracking-[.14em] text-ink-500">{label}</span><span className="mt-1 block break-words text-[16px]">{value}</span></span>
                  {href && <ArrowUpRight size={15} className="mt-1 shrink-0 text-ink-600" aria-hidden />}
                </>);
                return <li key={label} className="border-b border-ink/15">{href
                  ? <a href={href} target="_blank" rel="noreferrer" className="flex items-start gap-5 py-5 transition-colors hover:text-brand-500">{inner}</a>
                  : <div className="flex items-start gap-5 py-5">{inner}</div>}</li>;
              })}
            </ul>
            <p className="mt-7 text-[15px] text-ink-600">For a detailed custom order, <Link to="/bulk-enquiry" className="border-b-2 border-brand-500 font-semibold hover:text-brand-500">request a bulk quote</Link>.</p>
          </Reveal>
          <Reveal delay={0.1}><EnquiryForm kind="contact" title="Send a little hello." /></Reveal>
        </div>
      </div>
    </>
  );
}
