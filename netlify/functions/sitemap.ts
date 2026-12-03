import type { Handler } from '@netlify/functions';
import { adminClient } from './_lib';
import { esc, siteUrl } from './_mail';

const STATIC = ['/', '/shop', '/services', '/custom-tshirts', '/bulk-enquiry', '/reviews', '/about', '/faq', '/contact', '/shipping-policy', '/returns-policy', '/privacy-policy', '/terms'];

/** Served at /sitemap.xml (netlify.toml redirect). Active products and categories, cached for an hour. */
export const handler: Handler = async () => {
  const base = siteUrl();
  try {
    const db = adminClient();
    const [prods, cats] = await Promise.all([
      db.from('products').select('slug, created_at, updated_at').eq('is_active', true),
      db.from('categories').select('slug').eq('is_active', true),
    ]);
    if (prods.error) throw prods.error;
    if (cats.error) throw cats.error;
    const url = (loc: string, lastmod?: string) => `<url><loc>${esc(base + loc)}</loc>${lastmod ? `<lastmod>${esc(lastmod.slice(0, 10))}</lastmod>` : ''}</url>`;
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${STATIC.map((p) => url(p)).join('')}${(cats.data ?? []).map((c: any) => url(`/shop?cat=${c.slug}`)).join('')}${(prods.data ?? []).map((p: any) => url(`/product/${p.slug}`, p.updated_at || p.created_at)).join('')}</urlset>`;
    return { statusCode: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }, body: xml };
  } catch (e) {
    console.error('sitemap failed', e);
    return { statusCode: 500, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }, body: 'Sitemap unavailable' };
  }
};
