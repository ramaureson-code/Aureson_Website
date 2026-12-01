# Aureson Apparels — storefront, admin & payments

React + TypeScript + Vite + Tailwind CSS + Framer Motion + Lenis (smooth scroll), with Supabase (auth, database, storage) and Razorpay payments through Netlify Functions. Theme: moonlight silver surfaces, charcoal grey panels and text, and signal red used only for accents. Motion: brand intro, silver curtain page transitions, scroll progress bar, parallax and mouse-parallax hero, 3D tilt with glare on cards, magnetic buttons, count-up stats, category marquee, a scroll-pinned "how it works" section, hide-on-scroll header with a shared-layout nav underline, and inertial smooth scroll on desktop. Touch devices keep native scrolling, and everything switches off for "reduce motion".

> **Read this first — what is and isn't verified** (full list at the bottom)
> This project was written from your brief and the questionnaire answers. The reference site (`aureson.netlify.app`) and Google Drive were unreachable from the build environment, and the npm registry was blocked, so **`npm install` / `npm run build` have NOT been run** and nothing has been tested in a browser. Run the commands in step 1 on your computer and fix anything they report.

## 1. Run locally
```bash
npm install
cp .env.example .env      # then fill in the VITE_* values
npm run typecheck && npm run build   # must pass before deploying
npm run dev                          # storefront on http://localhost:5173
```
Payment functions need the Netlify CLI: `npx netlify dev` (put the server-only variables in `.env` too; `.env` is git-ignored).

## 2. Supabase setup
1. Create a project at supabase.com. Copy the **Project URL** and the **anon public key** (Settings → API).
2. SQL Editor → run these files **in order**: `supabase/migrations/001_schema.sql`, `002_rls.sql`, `003_storage.sql`, `004_seed.sql`, **`006_content_offers.sql`** (categories for upper/lower body, product page fields, discounts, coupons, banners, videos, editable site content) and **`007_growth_orders.sql`** (stock reservation at checkout, manual orders, GST invoice numbers, wishlist, newsletter, SEO fields, popularity). Run each once. Optionally run `005_sample_products_OPTIONAL.sql` for placeholder demo products (fake prices and stock, so delete them before launch).
3. Authentication → URL Configuration: set **Site URL** to your Netlify URL and add Redirect URLs `https://YOUR-SITE/login` and `https://YOUR-SITE/reset-password` (plus `http://localhost:5173/**` for local work).
4. **Create the first admin** (safe, role is never settable from the browser):
   - Register normally on the site, confirm the email, then in the SQL Editor run:
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
   ```
   - Sign in at `/staff-login`. Later staff can be promoted the same way (or by an existing admin).
5. Never put the **service_role** key in any `VITE_*` variable. It belongs only in Netlify's environment settings.

## 2b. Resend (email)
1. In Resend, your domain is already verified. Create an API key.
2. In Netlify → Environment variables add `RESEND_API_KEY`, `MAIL_FROM` (e.g. `Aureson Apparels <orders@auresonapparels.com>`, must be on the verified domain) and `MAIL_TO_SALES` (default `sales@auresonapparels.com`).
3. What it sends: enquiry and bulk forms (when the customer picks Email or Both) to sales plus an acknowledgement to the customer; "order paid" emails to the customer and to sales; and "Email customer this status" from Admin → Orders. If the keys are missing, mail is skipped and everything else still works.

## 2c. Growth features (new in this version)
- **Netlify variables:** `SITE_URL` (your live address, used in emails, sitemap and robots), `NEWSLETTER_SECRET` (any long random text, signs confirm/unsubscribe links), optional `INSTAGRAM_ACCESS_TOKEN` (automatic Instagram grid).
- **Admin → Site content** now has groups: *SEO & tracking* (Google Analytics ID, Meta Pixel ID, default title/description/share image), *Instagram*, *Newsletter* (welcome coupon), *Delivery* (delivery days), *Invoice* (business name, address, GSTIN, GST rate, HSN).
- **Tracking** loads only after the visitor accepts the cookie bar. Add your privacy wording to the Privacy policy.
- **Sitemap and robots** are served at `/sitemap.xml` and `/robots.txt`. Submit the sitemap in Google Search Console.
- **Page titles and product schema** are set by the browser after the page loads. Google reads this, but social apps (WhatsApp, Facebook) only see the default share tags, not per-product ones. Per-product share previews need server rendering, which is not part of this project.

## 3. Razorpay setup
1. In Razorpay (start in **Test mode**) copy the Key ID and Key Secret.
2. Dashboard → Settings → Webhooks → Add: URL `https://YOUR-SITE/.netlify/functions/razorpay-webhook`, set a secret, and enable `payment.captured`, `payment.failed` and `order.paid`.
3. Make sure payment capture is **automatic** (Settings → Payment Capture). The server only marks an order paid when Razorpay reports the payment as `captured`.
4. Enable UPI, cards and net banking. There is no COD in this project.

## 4. Deploy to Netlify
Push to GitHub, then Netlify → Add site → Import. The build settings come from `netlify.toml` (`npm run build`, publish `dist`, functions `netlify/functions`, SPA redirect included).

Environment variables (names only, set the values in Netlify → Site settings → Environment variables):

| Name | Used by | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | browser | no (public by design) |
| `VITE_RAZORPAY_KEY_ID` | browser (fallback only) | no |
| `VITE_WHATSAPP_NUMBER` (default `918870972097`), `VITE_INDIAMART_URL` (optional), `VITE_SITE_URL` | browser | no |
| `VITE_THEME` (`pastel` default, or `bento`) | browser | no |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | functions only | **yes** |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | functions only | **yes** |

### How payment is secured
1. `create-razorpay-order` checks the user's Supabase token, loads **prices and stock from the database**, calculates shipping on the server, creates the order (status `pending_payment`) and the Razorpay order.
2. After checkout, `verify-payment` checks the HMAC signature **and** re-fetches the payment from Razorpay, then calls the database function `mark_payment_paid`, which is atomic and idempotent.
3. `razorpay-webhook` verifies the signature on the raw body, skips duplicate event IDs through `webhook_events`, and uses the same database function. The browser callback alone is never trusted.
4. The browser cannot insert orders or payments (no RLS policy allows it) and cannot change its own role.

## 5. Where things are
- `src/` is the storefront, with `pages/admin/` for the admin dashboard. `src/index.css` holds the glossy theme (`.glass`, `.gloss-card`, `.btn-*`). `src/components/motion.tsx` holds the reusable animations.
- `shared/shipping.ts` holds the shipping rules, used by both the browser and the server.
- `netlify/functions/` has the Razorpay functions. `supabase/migrations/` has the SQL.
- `public/` has the logo files made from the logo you sent.

## 6. Assumptions and gaps (please review)
- **Shipping rule:** "Tamil Nadu ₹50 per kg; India ₹100 per T-shirt or below 1 kg up to 3 T-shirts" was read as: TN = ₹50 × kg (default 250 g per piece), rest of India = ₹100 per slab of 3 T-shirts. Rates are editable in Admin → Settings. Tell me if you meant something else.
- **Product photos are placeholders** (brand-coloured T-shirt illustrations). Upload your real photos in Admin → Products. Stock photos from Pinterest and similar sites were not used because they are copyrighted.
- **Catalogue, prices, size chart, review videos and policy text** were not provided. The size chart on product pages is indicative. Policy pages are drafts built from your answers, so have them reviewed. No fake testimonials are included.
- Emails go through Resend (see 2b). WhatsApp is not automated: the enquiry form opens a prefilled WhatsApp chat from the customer's own phone, and Admin → Orders has a "WhatsApp customer" button. Automatic WhatsApp needs the WhatsApp Business API.
- **Reference site thedaemon.in could not be opened** from the build environment, so the layout follows your written description, not that site.
- **Home order** (top to bottom): instruction steps, banner (image only, links to /shop, 21:9 desktop / 9:16 mobile), "Wear the Comfort" with the landscape video carousel, auto-scrolling reviews, Upper body / Lower body boxes, FAQ. Change wording and images in Admin → Site content; banners and videos have their own admin pages.
- **Discount rule:** a product's discount % and its bulk tiers do not stack; the better one applies. Coupons apply after that. Admin → Offers & coupons, and per product in Admin → Products.
- **Reviews:** signed-in customers can review a product; reviews wait for approval in Admin → Reviews.
- **Logic tests:** `npm run test:logic` checks pricing, coupons, shop filters, GST maths and pincode rules (38 checks).
- **Stock reservation:** when a customer starts paying, the pieces are held for 30 minutes so two people cannot pay for the last one. Stock itself is reduced when payment is confirmed. Cancelling or refunding an order in Admin puts the stock back.
- **Invoices (shop orders only):** every paid shop order gets an invoice number (AUR/2627/00001, financial-year based) and a printable invoice at `/invoice/:id` (button “Download invoice (PDF)”, choose Save as PDF in the print window; customers also get it from Orders → Download invoice). Custom and bulk jobs do not get one from the website. **GST assumption:** prices are GST-inclusive with one rate for the whole invoice (default 5%); set the rate, GSTIN and HSN in Admin and confirm with your accountant. No GSTIN = plain invoice without a GST split.
- **Manual orders:** Admin → New manual order, for phone/WhatsApp/counter sales of shop products. Stock is reduced, an invoice number is issued, and you can email the summary.
- **Interactive product viewing:** product pages show Photos by default. If you add a 360° photo set (12 to 36 photos, Admin → Products) a "360°" tab appears: drag, swipe or use arrow keys to turn the product. If you upload a `.glb` model a "3D" tab appears (Three.js, loaded only when opened; falls back to photos if WebGL or the file fails). Nothing is shown for products without these assets. Run migration `008_product_3d.sql` first. Draco-compressed GLBs are not supported yet.
- **Bulk orders:** no live estimate. The page only collects the requirement and emails it to sales@auresonapparels.com (and/or WhatsApp, whichever channel the customer picks).
- **Instagram:** every tile, image or video, opens the post (or your Instagram page if no link). Add an optional video per tile in Admin → Site content; the auto feed also returns videos.
- **Theme:** cement grey surfaces (`cement` scale in tailwind.config.js, `src/index.css`).
- **Newsletter:** double opt-in (people confirm by email), unsubscribe link in every mail, send from Admin → Newsletter (max 1000 per send).
- **Pincode check:** uses India Post's free public lookup from the visitor's browser. If it is unreachable, only Tamil Nadu is detected and the estimate is marked approximate. Delivery days are set in Site content.
- **Wishlist and recently viewed:** guests keep them in the browser; signed-in customers' wishlists sync to their account.
- IndiaMART and Instagram are links only (set `VITE_INDIAMART_URL`). Public order tracking needs sign-in.
- Stock is deducted when payment is confirmed, not reserved at checkout, so two buyers could race for the last item (the second payment would still succeed, so watch low stock).
- The design is my own interpretation, because the live site could not be inspected. Colours: moonlight silver (`#e8ebef` and lighter), charcoal `#1d2126`, signal red `#e5232d` (tokens in `tailwind.config.js` and `src/index.css`). Change them there.

## 7. Status
**Implemented:** storefront (home layout, shop with working filters, search with suggestions, popularity sort, New arrivals, Amazon-style product pages with delivery check, wishlist, recently viewed, related rail), cart/checkout with discounts, coupons and pincode autofill, enquiry/bulk/contact forms (WhatsApp and/or email), bulk quote builder, GST invoices, newsletter, Instagram grid, SEO (titles, descriptions, product schema, sitemap, robots), optional Analytics/Pixel with consent; admin (dashboard charts, products with SEO fields, categories, offers & coupons, site content, banners, videos, reviews, orders incl. manual orders and customer emails, enquiries, newsletter, quote builder, staff, settings).
**Executed here:** TypeScript syntax parse of every source file, an import/export resolution check, a semantic type check that could only run without the installed packages (no real errors found beyond that limit), and 38 logic tests. `npm install` and `npm run build` could not run here (no npm registry access), the SQL migrations have not been run on a real Supabase project, and nothing was opened in a browser.
**You still need to do:** run migrations 006 and 007, set the Netlify variables, `npm install`, `npm run typecheck`, `npm run build`, then work through `TESTING.md`. Expect a few small fixes on the first build.
