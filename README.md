# Aureson Apparels — storefront, admin & payments

React + TypeScript + Vite + Tailwind CSS + Framer Motion + Lenis (smooth scroll), with Supabase (auth, database, storage) and Razorpay payments through Netlify Functions. The look is the **Sport** theme (the default): bold sportswear, near-black and warm white with signal red `#e5232d`, condensed uppercase headlines, large photography and strong but smooth motion, with the logo and its "Be sportive" line. The earlier looks are still there: set `VITE_SITE_THEME=studio`, `pastel` or `bento`, or add `?theme=pastel` to any address to preview one. The Services page (`/services`) is part of the main menu.

> **Read this first — what is and isn't verified** (full list at the bottom)
> `npm install`, `npm run typecheck`, `npm test` and `npm run build` pass. Every SQL migration runs in the database tests on a real Postgres (PGlite) with a Supabase stand-in. **Not yet done:** running against a real Supabase project, Netlify site, Razorpay account or Resend domain, and testing in a browser. Work through `TESTING.md` for that. How the backend fits together is in **`BACKEND.md`**.

## 1. Run locally
```bash
npm install
cp .env.example .env      # then fill in the VITE_* values
npm run typecheck && npm test && npm run build   # must pass before deploying
npm run dev                                      # storefront on http://localhost:5173
```
Payment functions need the Netlify CLI: `npm run netlify` (same as `npx netlify-cli dev`; site and functions on http://localhost:8888). Put the server-only variables in `.env` too; `.env` is git-ignored. Run the scheduled job by hand with `npx netlify-cli functions:invoke housekeeping`.

**No Supabase project yet?** `npm run dev:mock` starts the site with a local stand-in for Supabase (sample products, reviews and orders) on http://localhost:5173, for design work. To see the signed-in pages, run the one-line snippet at the top of `scripts/dev/mock-supabase.mjs` in the browser console; `MOCK_ROLE=admin npm run dev:mock` opens the admin pages too. Checkout and enquiry forms need the real functions (`npm run netlify`).

`npm test` runs three suites: `test:logic` (pricing, shipping, GST, filters), `test:functions` (request checks, auth gates, signatures, no network) and `test:db` (every migration on Postgres, then payments, stock, coupons, invoices and row-level security).

## 2. Supabase setup
1. Create a project at supabase.com. Copy the **Project URL** and the **anon public key** (Settings → API).
2. SQL Editor → run each file in `supabase/migrations/` **once, in this order, one file per run**:

   | File | What it sets up |
   |---|---|
   | `001_schema.sql` | Tables, payment functions, webhook log |
   | `002_rls.sql` | Row-level security |
   | `003_storage.sql` | Storage buckets and their rules |
   | `004_seed.sql` | Categories and default settings |
   | `006_content_offers.sql` | Categories for upper/lower body, product page fields, discounts, coupons, banners, videos, site content |
   | `007_growth_orders.sql` | Stock holds at checkout, manual orders, invoice numbers, wishlist, newsletter, SEO fields |
   | `008_product_3d.sql` | 360° photo list and 3D model URL per product, `product-media` bucket |
   | `009_order_expired_status.sql` | Adds the `expired` order status. **Run it on its own**, before 010 |
   | `010_backend_hardening.sql` | One stock path, atomic checkout, coupon holds, late payments, rate limits, signed enquiry uploads, tighter admin rights |
   | `011_payment_details.sql` | Records the payment method (UPI, card…) and the time each payment was confirmed |
   | `012_service_role_grants.sql` | Table access for the server functions. **Required on new Supabase projects**, which no longer grant it by default; without it checkout, payments and enquiries fail with "permission denied" |

   There is no 005 any more: the placeholder demo products are in `supabase/samples/sample_products.sql`. Run that only on a test project (fake prices and stock).
   To fill a store with browsable test data (14 products with sizes, colours and stock, including a sold-out, a made-to-order and a hidden one), paste `supabase/samples/test_products.sql` into the SQL Editor. Every slug starts with `test-`, and the last lines of the file show how to remove them all.

   **Easier: `npm run db:migrate`.** Set `DATABASE_URL` to the connection string from Supabase → Connect (in your shell, or in the git-ignored `.env`), then run it. It applies only the files that have not run yet, one transaction per file, and records them in the same history table the Supabase CLI uses. `npm run db:migrate -- --status` lists applied and pending files without changing anything.
3. Authentication → URL Configuration: set **Site URL** to your Netlify URL and add Redirect URLs `https://YOUR-SITE/login` and `https://YOUR-SITE/reset-password` (plus `http://localhost:5173/**` for local work).
4. **Create the first admin** (safe, role is never settable from the browser):
   - Register normally on the site, confirm the email, then in the SQL Editor run:
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
   ```
   - Sign in at `/staff-login`. Later staff can be promoted the same way (or by an existing admin).
5. Never put the **service_role** key in any `VITE_*` variable. It belongs only in Netlify's environment settings.

### Can't sign in? (staff login or admin)

Use the message on screen to find the cause:

| Message | Cause and fix |
| --- | --- |
| "Email or password is incorrect." | Wrong password, or no account for that email. Check Authentication → Users in Supabase. Reset it at `/forgot-password`, or create the user there with a password you choose and **Auto Confirm User** ticked |
| "Confirm your email first." | The account exists but was never confirmed. Authentication → Users → ⋯ → **Confirm user** (or switch off "Confirm email" under Authentication → Providers → Email while you set up). Supabase's built-in mail sender allows only a few emails an hour, so the link may never arrive |
| "Too many attempts. Try again in N seconds." | Five wrong tries lock the form for a minute in that browser tab. Wait, or open a new tab |
| "…is a customer account (role: customer), not staff." | Signed in fine, but the account is not an admin yet. Run the `update public.profiles set role = 'admin' …` line from step 4 with that exact email |
| "…has no profile record" (or "Account not set up") | The account exists in Authentication but has no row in `public.profiles`, so the `update` in step 4 changed 0 rows. Repair it (below), then promote it |
| The page does nothing, or you are sent back to the login page | The site is running without these `.env` values. Vite reads `.env` only at start: stop the dev server and run `npm run dev` again. Make sure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set |

Repair missing profile rows, then promote your email (SQL Editor; safe to run more than once):

```sql
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
select email, role from public.profiles where email = 'YOUR-EMAIL@example.com';  -- should show role = admin
```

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
| `VITE_SITE_THEME` (`sport` default, the bold sportswear look; or `studio`, `pastel`, `bento`). Renamed from `VITE_THEME`: an old `VITE_THEME` value in Netlify is ignored and can be deleted | browser | no |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | functions only | **yes** |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | functions only | **yes** |
| `NEWSLETTER_SECRET` (required: signs confirm and unsubscribe links) | functions only | **yes** |
| `RESEND_API_KEY` (email is skipped if missing) | functions only | **yes** |
| `MAIL_FROM`, `MAIL_TO_SALES` (default `sales@auresonapparels.com`), `SITE_URL` | functions only | no |
| `INSTAGRAM_ACCESS_TOKEN` (optional) | functions only | **yes** |

After deploying, check that all 15 functions appear under Netlify → Functions, and that `housekeeping` shows as scheduled.

**The `VITE_` values are baked into the site when it is built**, so after adding or changing one, run Netlify → Deploys → Trigger deploy → *Clear cache and deploy site*. Until then the site shows "Setup needed: Supabase keys are not configured yet".

**Deploy fails with "Secrets scanning found secrets in build output"?** Netlify fails a build when the value of a variable marked *secret* appears in the built site. The public values (the `VITE_` ones, `SUPABASE_URL`, `SITE_URL`, the mail addresses) must appear there, so `netlify.toml` lists them in `SECRETS_SCAN_OMIT_KEYS`. Keep that list in step with the table above, and never add the real secrets to it.

### How payment is secured
1. `create-razorpay-order` checks the user's Supabase token, loads **prices and stock from the database**, calculates shipping on the server, then calls the database function `create_online_order`. That function creates the order, its items, a 30-minute stock hold and the coupon hold in one transaction. Then it creates the Razorpay order.
2. After checkout, `verify-payment` checks the HMAC signature **and** re-fetches the payment from Razorpay, then calls the database function `mark_payment_paid`, which is atomic and idempotent.
3. `razorpay-webhook` verifies the signature on the raw body, skips duplicate event IDs through `webhook_events`, and uses the same database function. The browser callback alone is never trusted.
4. Every 15 minutes, `housekeeping` asks Razorpay about orders still unpaid after 2 hours. It confirms any payment whose webhook was missed and marks the rest `expired`. A payment that still arrives later reinstates the order.
5. The browser cannot insert orders or payments (no RLS policy allows it), cannot change its own role, and admins can change only an order's status, courier, tracking number and note.

## 5. Where things are
- `src/` is the storefront, with `pages/admin/` for the admin dashboard. `src/index.css` holds the glossy theme (`.glass`, `.gloss-card`, `.btn-*`). `src/components/motion.tsx` holds the reusable animations.
- `src/app-ui.css` and `src/components/app-ui.tsx` are the shared admin and account UI (page header, panel, stat card, badge, search, filters, tables). `DESIGN_SYSTEM.md` lists them.
- `shared/shipping.ts` holds the shipping rules, used by both the browser and the server.
- `netlify/functions/` has the server functions (`_lib`, `_razorpay`, `_mail`, `_pricing` are shared helpers, not endpoints). `supabase/migrations/` has the SQL. `scripts/` has the three test suites.
- `BACKEND.md` explains the backend: endpoints, the order lifecycle, stock, coupons, security and operations.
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
- **Stock reservation:** when a customer starts paying, the pieces (and a coupon with limited uses) are held for 30 minutes so two people cannot pay for the last one. Stock itself is reduced when payment is confirmed. Cancelling or refunding an order in Admin puts back exactly what it took. Online orders still unpaid after 2 hours become "Payment not completed" (`expired`).
- **Invoices (shop orders only):** every paid shop order gets an invoice number (AUR/2627/00001, financial-year based) and a printable invoice at `/invoice/:id` (button “Download invoice (PDF)”, choose Save as PDF in the print window; customers also get it from Orders → Download invoice). Custom and bulk jobs do not get one from the website. **GST assumption:** prices are GST-inclusive with one rate for the whole invoice (default 5%); set the rate, GSTIN and HSN in Admin and confirm with your accountant. No GSTIN = plain invoice without a GST split.
- **Manual orders:** Admin → New manual order, for phone/WhatsApp/counter sales of shop products. Paid orders reduce stock, get an invoice number and can be emailed. "Awaiting payment" orders take no stock and get no invoice until you set them to Paid in Admin → Orders. If stock is short at that moment, the change is refused with the number available.
- **Shop cards:** photo first (a clean drawing of the garment until you upload a photo), a second photo on hover when the product has one, colour dots (each opens the product in that colour), a save-to-wishlist heart, and **Quick view**: choose colour, size and quantity and add to cart without leaving the page. Only exceptions get a badge: Sold out, "Only N left" (10 or fewer pieces in all), Made to order, New, and the discount. The cards no longer build a 3D model or flip; the 3D and 360° views stay on the product page.
- **Mini cart:** adding to cart opens a slide-out cart (change quantities, remove, see the subtotal). It points out the next bulk discount ("Add 28 more of this to get 8% off") using each product's own bulk tiers. The header bag opens it too; the full cart page is still there.
- **Home page product rows:** "Featured" (products marked Featured) and "New arrivals" (added in the last 30 days, or marked New arrival). Each hides itself when empty; headings are editable in Admin → Site content → Home.
- **Custom T-shirts designer:** visitors see their colour, name, number and logo on a live shirt (front and back) and send it into the enquiry form with one click. **Lookbook** (two rows of photos sliding opposite ways), a photo beside the sign-in form, a searchable FAQ, a bolder Contact page, Bulk page and 404, and a back-to-top button.
- **Small touches:** a "Saved to wishlist" confirmation, the header shrinks a little once you scroll, header links draw an underline on hover. All motion is switched off for visitors who ask their device for reduced motion.
- **Interactive product viewing:** product pages show Photos by default. If you add a 360° photo set (12 to 36 photos, Admin → Products) a "360°" tab appears: drag, swipe or use arrow keys to turn the product. If you upload a `.glb` model a "3D" tab appears (Three.js, loaded only when opened; falls back to photos if WebGL or the file fails). Nothing is shown for products without these assets. Run migration `008_product_3d.sql` first. Draco-compressed GLBs are not supported yet.
- **Bulk orders:** no live estimate. The page only collects the requirement and emails it to sales@auresonapparels.com (and/or WhatsApp, whichever channel the customer picks).
- **Instagram:** every tile, image or video, opens the post (or your Instagram page if no link). Add an optional video per tile in Admin → Site content; the auto feed also returns videos.
- **Theme:** Studio by default (matches aureson.netlify.app). Colours and fonts are the `studio` block at the end of `src/index.css`. The home page has a "What we do" services section (edit it in Admin → Site content → Home); it is linked as "What we do" in the top menu (it scrolls to the section on the home page); there is no separate Services page, as on the live site. The six photos on the home, About and Custom T-shirts pages are in `public/images/` (copied from the live site); replace them in Admin → Site content, or swap the files.
- **Newsletter:** double opt-in (people confirm by email), unsubscribe link in every mail, send from Admin → Newsletter (max 1000 per send).
- **Pincode check:** uses India Post's free public lookup from the visitor's browser. If it is unreachable, only Tamil Nadu is detected and the estimate is marked approximate. Delivery days are set in Site content.
- **Wishlist and recently viewed:** guests keep them in the browser; signed-in customers' wishlists sync to their account.
- IndiaMART and Instagram are links only (set `VITE_INDIAMART_URL`). Public order tracking needs sign-in.
- The design is my own interpretation, because the live site could not be inspected. Colours: moonlight silver (`#e8ebef` and lighter), charcoal `#1d2126`, signal red `#e5232d` (tokens in `tailwind.config.js` and `src/index.css`). Change them there.

## 7. Status
**Implemented:** storefront (home layout, shop with working filters, search with suggestions, popularity sort, New arrivals, Amazon-style product pages with delivery check, wishlist, recently viewed, related rail), cart/checkout with discounts, coupons and pincode autofill, enquiry/bulk/contact forms (WhatsApp and/or email), bulk quote builder, GST invoices, newsletter, Instagram grid, SEO (titles, descriptions, product schema, sitemap, robots), optional Analytics/Pixel with consent; admin (dashboard charts, products with SEO fields, categories, offers & coupons, site content, banners, videos, reviews, orders incl. manual orders and customer emails, enquiries, newsletter, quote builder, staff, settings).
**Executed:** `npm install`, `npm run typecheck`, `npm run build`, and `npm test`: 39 logic checks, 15 function checks, and 36 database checks, run twice (with the default privileges of new and of older Supabase projects). The database checks run all migrations on Postgres and cover payments, stock, coupons, invoices and row-level security. All 15 functions bundle with esbuild. The storefront and admin pages are the design of the first commit; only the enquiry file upload works differently behind the scenes (secure upload links). The database tests need about 1 GB of free memory.
**Not executed:** the migrations on a real Supabase project, the functions on Netlify, Razorpay test payments, Resend email, and the storefront in a browser.
**You still need to do:** run migrations 001–004 and 006–012 (section 2), set the Netlify variables, deploy, then work through `TESTING.md`.
