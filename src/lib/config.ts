export const SITE = {
  name: 'Aureson Apparels',
  tagline: 'Be sportive',
  since: 2022,
  location: 'Tiruppur, Tamil Nadu, India',
  email: 'sales@auresonapparels.com',
  phoneDisplay: '+91 88709 72097',
  whatsapp: (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '918870972097',
  instagram: 'aureson_apparels',
  indiamart: (import.meta.env.VITE_INDIAMART_URL as string | undefined) || '',
  razorpayKey: (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined) || '',
  moq: 30,
};

export const waLink = (text: string) =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
