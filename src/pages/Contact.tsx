import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { PageHero } from '../components/ui';
import EnquiryForm from '../components/EnquiryForm';
import { Reveal } from '../components/motion';
import { useSite } from '../lib/content';

/** Contact, laid out like the reference site: contact rows on the left, a "send a little hello" card on the right. */
export default function Contact() {
  const site = useSite();
  const rows = [
    { Icon: Mail, label: 'Email us', value: site.email, href: `mailto:${site.email}` },
    { Icon: Phone, label: 'Call us', value: site.phone, href: `tel:+${site.whatsapp}` },
    { Icon: Instagram, label: 'Follow us', value: `@${site.instagram}`, href: `https://instagram.com/${site.instagram}` },
    { Icon: MapPin, label: 'Based in', value: site.address, href: '' },
  ];
  return (
    <>
      <PageHero eyebrow="Let's talk apparel" title="Good things start with hello.">A question, an idea or a whole new collection. We&apos;re here for it.</PageHero>
      <div className="container-x grid gap-12 pb-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-24 lg:pb-24">
        <Reveal>
          <h2 className="display-sm !text-[1.9rem]">Let&apos;s make it happen.</h2>
          <p className="lead mt-5 max-w-md !text-[15px]">Connect with us for product questions, order support or your next custom apparel project.</p>
          <ul className="mt-10 border-t hairline">
            {rows.map(({ Icon, label, value, href }) => {
              const inner = (<>
                <Icon size={18} strokeWidth={1.5} className="mt-1 shrink-0 text-ink-700" aria-hidden />
                <span className="min-w-0 flex-1"><span className="block text-[12px] text-ink-500">{label}</span><span className="mt-1 block break-words text-[16px] text-ink">{value}</span></span>
                {href && <ArrowUpRight size={14} className="mt-1 shrink-0 text-ink-600" aria-hidden />}
              </>);
              return <li key={label} className="border-b hairline">{href
                ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="flex items-start gap-5 py-6 transition-colors hover:text-brand-500">{inner}</a>
                : <div className="flex items-start gap-5 py-6">{inner}</div>}</li>;
            })}
          </ul>
          <a href={site.wa('Hi Aureson Apparels!')} target="_blank" rel="noreferrer" className="btn btn-dark mt-9 gap-8">Chat on WhatsApp <ArrowUpRight size={16} /></a>
          <p className="mt-6 text-[15px] text-ink-600">For a detailed custom order, <Link to="/bulk-enquiry" className="border-b border-ink-600 hover:text-brand-500">request a bulk quote</Link>.</p>
        </Reveal>
        <Reveal delay={0.1}><EnquiryForm kind="contact" title="Send a little hello." /></Reveal>
      </div>
    </>
  );
}
