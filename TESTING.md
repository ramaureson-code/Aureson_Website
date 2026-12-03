# Manual testing checklist

The automated suites (`npm test`) already pass on a developer machine. They run the SQL on Postgres with a Supabase stand-in and check the functions without network. Everything below must still be checked on the **real** Supabase project, Netlify site, Razorpay test account and Resend domain.

## Build
- [ ] `npm install`, `npm run typecheck`, `npm test`, `npm run build` all succeed

## Authentication & authorization
- [ ] Register → confirmation email → sign in → sign out
- [ ] Forgot password → email link → `/reset-password` sets a new password
- [ ] Signed-out user visiting `/checkout`, `/orders` or `/account` is sent to `/login`
- [ ] A normal customer visiting `/admin` sees "Access denied"
- [ ] In the browser console as a customer, run `supabase.from('profiles').update({role:'admin'}).eq('id', <own id>)` → error/no change
- [ ] Promote your account with the SQL; `/staff-login` → `/admin` works

## RLS (use two customer accounts, A and B)
- [ ] A cannot read B's orders, order_items or payments
- [ ] A cannot insert into `orders`, `payments` or `order_items` directly
- [ ] Anonymous users can read active products and approved reviews only
- [ ] Anonymous users can insert an enquiry but cannot read enquiries
- [ ] `webhook_events` is unreadable with the anon and customer keys
- [ ] A customer cannot call `mark_payment_paid` via RPC

## Storefront
- [ ] Shop filters, search and sort. Product page colour/size selection, out-of-stock sizes disabled, size chart modal
- [ ] Cart quantity changes persist after a refresh
- [ ] Custom and bulk forms: submit with a PNG and a PDF; admin can open the files; a >10 MB file and an SVG are rejected
- [ ] Reviews carousel (3 cards on desktop, swipe on mobile, video plays on click)
- [ ] Mobile (360px), tablet (768px), desktop (1280px+): no horizontal scroll, menus work

## Payments (Razorpay TEST mode)
- [ ] Successful UPI/card payment → order becomes `paid`, stock reduces, success page shows
- [ ] Failed payment → order stays `pending_payment`, no stock change, clear error shown
- [ ] Close the payment window → cart is kept, the message shows
- [ ] Tamper with the cart price in localStorage → the charged amount is still the server price
- [ ] Order more than the stock → "Only N left" error
- [ ] Webhook: resend the same event from the Razorpay dashboard → the second call returns `duplicate`, and stock is not deducted twice
- [ ] Webhook with a wrong secret → 400
- [ ] Shipping: Tamil Nadu 1 tee = ₹50; Maharashtra 3 tees = ₹100; 4 tees = ₹200

## Admin
- [ ] Add, edit and delete a product with images and variants; it appears in the shop
- [ ] Change an order's status, courier and tracking; the customer sees it under Orders
- [ ] Update enquiry status and notes; add, publish and delete a review; change shipping rates and the announcement

## Motion & accessibility
- [ ] Page transitions, hero parallax, staggered reveals and shine sweeps feel smooth on a mid-range phone
- [ ] With OS "Reduce motion" on: no parallax, floating or sweeping effects
- [ ] Keyboard: Tab reaches all menus, dialogs and forms, and focus rings are visible
- [ ] No layout jumps while images load (fixed aspect ratios)

## Advanced motion (new)
- [ ] First visit shows the silver intro once; reload in the same tab does not repeat it
- [ ] Every route change shows the silver/red curtain wipe, then content rises; links stay clickable during it
- [ ] Desktop: smooth inertial scroll works; opening the mobile drawer or a modal stops background scroll; admin pages scroll natively
- [ ] Phone: native scrolling, no custom cursor, no tilt, no lag while scrolling the home page
- [ ] Home: "How it works" pins and steps 1 to 4 change with scroll, then releases; on mobile it shows a plain list
- [ ] Header hides when scrolling down and returns when scrolling up; the nav underline glides between links
- [ ] Product cards tilt and show a glare only with a mouse; stats count up once
- [ ] OS "Reduce motion" on: no intro, no curtain, no tilt/parallax/marquee, and the page is still fully usable

## New flows (added with the product-page / admin update)
- **Enquiry form:** submit with each of WhatsApp / Email / Both. Check the row appears in Admin → Enquiries, sales@ receives the mail (Email/Both), and WhatsApp opens prefilled (WhatsApp/Both). Submit 6 times with one phone number: the 6th should be refused.
- **Shop filters:** body part, category, price, size + colour together, availability, offers; URL should change and survive refresh; clear all.
- **Product page:** gallery, size chart, offers and bulk tiers update the price, tabs highlight while scrolling, reviews (post one while signed in, approve it in admin), related rail scrolls sideways.
- **Discounts:** set a product % and a bulk tier; cart and checkout totals must match the amount Razorpay asks for. Create a coupon, apply it, pay in test mode, confirm used_count goes up.
- **Home:** banner click goes to /shop; phone shows the 9:16 image; videos swipe and auto-advance; reviews marquee moves; Upper/Lower boxes open the filtered shop.
- **Admin:** edit text and an image in Site content and reload the storefront; add/hide a banner and video; promote and demote a staff user.
- **Favicon:** the logo shows in the browser tab (hard-refresh once).

## Growth update checklist
- **Stock reservation:** with 1 piece left, start checkout in two browsers: the second should be refused until the first pays or 30 minutes pass. Pay in test mode: stock drops by one. Cancel the order in Admin: stock returns.
- **Manual order:** create one as Paid (stock down, invoice number appears, invoice page opens), one as Awaiting payment (no invoice, stock unchanged), one with more than the stock (refused). Set the Awaiting payment one to Paid in Admin → Orders: stock goes down and an invoice number appears.
- **Invoice:** open from Orders and Admin; check the GST split (same state = CGST+SGST, other state = IGST), amount in words, Print preview hides the site header and footer.
- **Search:** header magnifier or press `/`; suggestions, arrow keys, Enter goes to Shop with `?q=`. Sort "Most popular" after a few paid orders.
- **Wishlist:** heart on cards and product page; works signed-out; sign in and check it merges; /wishlist page.
- **Pincode:** product page box with 600001 (Tamil Nadu), 110001 (Delhi) and 999999 (invalid). Checkout: typing a pincode fills state and city.
- **Newsletter:** subscribe in the footer, receive the confirmation mail, click it, check Admin → Newsletter, send a test then a real send, click Unsubscribe.
- **Instagram:** add 3 posts in Site content, check the home page grid.
- **SEO and tracking:** page titles change per page; product page has JSON-LD (Google Rich Results Test); `/sitemap.xml` and `/robots.txt` load; with a GA ID set, the cookie bar appears and GA Realtime shows a visit after Accept.
- **Bulk page:** submit an enquiry, confirm it arrives by email and shows no estimate. **Instagram:** click an image tile and a video tile, both must open Instagram. **Invoice:** download from Orders for a shop order and save as PDF.
- **Dashboard:** charts match the orders you created.

- **Sport theme, Home and Services:** open / at 1440 and 390 px. The hero lines slide up, the photo drifts as you scroll, the ticker moves, the category row swipes, the two photo reveals (custom band and layered pair) open when scrolled into view (also on a phone), the numbers count up once. Header links are uppercase with a red underline; the announcement bar is red. /services shows six services, the audience pills, four steps and six facts, and the main menu has a Services link. With the OS "reduce motion" setting on, nothing moves.
- **T-shirt designer** (/custom-tshirts): pick a colour (the shirt changes), choose Back (it turns round), type a name and number (drawn in capitals), add a PNG logo (listed, drawn on the shirt), then "Use this design in my enquiry": the page scrolls to the form and Colour, Design placement and Notes are filled in, and the logo is already attached. Send the enquiry and confirm the logo arrives with it.
- **Pages:** /bulk-enquiry, /contact, /faq (type in the search box), /login and /register (photo beside the form on a laptop, none on a phone), a missing address such as /nope (the big 404), and the lookbook on Home and About (rows slide opposite ways; hovering a photo brings back its colour). Scroll down: a back-to-top button appears bottom left.
- **Theme variable:** the switch is now `VITE_SITE_THEME`. An old `VITE_THEME=studio` in .env or Netlify is ignored; remove it when convenient.
- **Shop cards and Quick view:** on /shop and the Home rows, hover a card (the Quick view pill slides up) and on a phone check the round eye button. Open Quick view: pressing Add to cart before choosing a size says so; choosing a size and adding closes it and opens the mini cart. Tab through the popup (focus stays inside), Escape closes it. Colour dots open the product in that colour. Hover a dot on a card without a photo: the drawing changes colour.
- **Mini cart:** + and − change the quantity, the bin removes the line, Escape or the dark area closes it. For a product with bulk tiers the hint "Add N more … to get X% off" shows and its bar fills as you add. On /cart and /checkout the header bag goes to the cart page instead of opening the drawer. The page behind must not scroll while it is open, and must scroll again after.
- **Header and motion:** the header shrinks after a short scroll and grows back at the top; with the OS "reduce motion" setting on, nothing slides or fades.
- **3D / 360° viewer:** after `npm install` (adds `three`), upload 12+ turntable photos and a small .glb to a product in Admin. Check the 360° and 3D tabs on desktop and a phone (drag, swipe, page still scrolls vertically), then try a broken model URL and confirm it falls back to photos.

## Backend hardening (migrations 009 and 010)

To make an order look old without waiting, backdate it in the SQL Editor: `update public.orders set created_at = now() - interval '3 hours' where order_number = 'AUR-…';`. Then run the job: on Netlify, wait for the next quarter hour (Functions → housekeeping → logs); locally, run `npx netlify-cli functions:invoke housekeeping`.

- [ ] Netlify → Functions lists 15 functions and marks `housekeeping` as scheduled; its log shows a JSON report every 15 minutes
- [ ] **Expiry:** start a checkout, close the payment window, backdate the order, run the job → the order shows "Payment not completed" for the customer and in Admin, and the held pieces can be bought again
- [ ] **Missed webhook:** disable the webhook in Razorpay, pay an order in test mode and close the tab before the success page. Backdate the order and run the job → the order is Paid and both emails arrive. Re-enable the webhook afterwards
- [ ] **Coupon with max uses 1:** apply it in browser A and open the payment window without paying. In browser B, applying it says "being used in another checkout". Pay in A; B now gets "This coupon has been fully used."
- [ ] **Admin rights:** as admin, run `supabase.from('orders').update({ total: 1 }).eq('id', '<id>')` in the console → permission denied. Status, courier, tracking and note still save from Admin → Orders
- [ ] **Manual order short of stock:** create an Awaiting payment order for more pieces than are in stock, then set it to Paid → "Not enough stock … available", and nothing changes
- [ ] **Enquiry files:** a PDF attaches and opens from Admin → Enquiries. As an anonymous visitor, `supabase.storage.from('enquiry-uploads').upload('incoming/x.pdf', new Blob(['x']))` is refused. A file uploaded but never sent with an enquiry disappears from Storage a day later
- [ ] **Rate limits:** the 6th enquiry from one phone number in an hour is refused (also when the number is typed with spaces). The 11th newsletter sign-up from one connection in an hour is refused
- [ ] **Newsletter:** sending the same subject twice within 10 minutes is refused the second time; Past emails shows the sent count; the Unsubscribe button Gmail shows at the top of a campaign works (one-click)
- [ ] **Sales alerts:** with `MAIL_TO_SALES` set, an "[Action needed]" email arrives if a payment is captured for a cancelled order (rare; the database tests cover the logic)

## Payments (migration 011)

- [ ] Decline a test payment: Checkout shows the failure message, the order stays unpaid, and paying again with another method works
- [ ] Close the Razorpay window without paying: the cart is kept and you can pay again
- [ ] After a successful test payment, Supabase → Table editor → payments shows the method (upi, card…) and paid_at for it

## Look of the site (matches aureson.netlify.app)

- [ ] Open the live reference and your site side by side at 1440 px: home (hero panel and photo, feature strip, "The Aureson edit", custom apparel panel, three steps, story band), Shop, Customized T-shirts, About, Contact. Layout, fonts and colours should read the same
- [ ] Top menu: "What we do" sits between Shop and Customized T-shirts. On Home it scrolls to the section and is the only link highlighted while the section is on screen; from About it opens Home at the section; on a phone it is in the menu drawer and closes the drawer. All six links stay on one line at 1024 px
- [ ] Home → "What we do": six services with icons between the custom-apparel panel and "Made personal. Made simple."; edit them in Admin → Site content → Home ("What we do …" fields); "Request a bulk quote" opens the bulk enquiry
- [ ] At 390 px the home hero shows the photo behind the headline with the frosted caption card; the header shows the logo, search, account, cart and menu; no page scrolls sideways
- [ ] Shop with no products shows "The next chapter is taking shape." and a quote button; add a product and the filters and product grid appear
- [ ] Admin → Site content → Home / About / Custom T-shirts: change a headline or photo, save, and see it on the page. Two-line headlines use one line per line in the box
- [ ] Admin → Site content → Home → steps: edit a step and save; the home page "Made personal. Made simple." shows the new text
- [ ] `VITE_SITE_THEME` in Netlify is unset or `sport` (a value of `studio`, `pastel` or `bento` there overrides the new look; the old `VITE_THEME` is ignored)

## Theme switch (Fresh Pastel and Bento)

- [ ] Build with `VITE_SITE_THEME` unset: the bold sportswear look (`sport`). `VITE_SITE_THEME=pastel` gives the first version look.
- [ ] Build with `VITE_SITE_THEME=bento`: home, shop, product, cart, checkout, login, account, orders, custom T-shirts, bulk enquiry, contact, FAQ, policies and admin all show the Bento look with the same content.
- [ ] `?theme=bento` and `?theme=pastel` switch the look on any page.
- [ ] Widths 360, 390, 768, 1024, 1440 and 1920: no horizontal scroll on any page, in either theme.
- [ ] Bento: body text and buttons meet WCAG AA contrast; field borders are visible on focus.
- [ ] Bento: Geist loads from Google Fonts (check the network tab); the admin sidebar is black.
- [ ] Reduced motion (OS setting on): tiles appear without moving, in both themes.
- [ ] Nothing in the cart, checkout, auth, Razorpay or form flows changed between the two themes.

## Features and security pass

- [ ] Intro: "AURESON APPARELS" opens tight and widens once per browser session; skipped with reduced motion.
- [ ] Loader: three red dots bounce while data loads.
- [ ] Headings (page titles and the FAQ heading) reveal one line at a time; breaks match the real width at 360 and 1440.
- [ ] Product and cart quantity: the number slides up or down on + and -.
- [ ] Header: a floating pill; it compacts after scrolling; the menu opens and closes by keyboard.
- [ ] Sign-in: after 5 wrong passwords in one tab the form waits 60 seconds; wrong details show "Email or password is incorrect."
- [ ] Staff login: a customer account is signed out with "This account does not have staff access."
- [ ] /admin: signed-out visitors go to staff login; customers see "Access denied".
- [ ] RLS: as customer A, an order, its items and payment of customer B cannot be read (use two accounts).
- [ ] Cookies policy (/cookies) is linked from the footer and the cookie banner; the banner appears only when analytics IDs are set.
- [ ] HTTPS: the site and every asset load over https; the response carries Strict-Transport-Security.
- [ ] Errors: a forced crash shows "Something went wrong" with a refresh button, not a stack trace.

## Admin and account screens (app-ui layer)

Sign in as an admin (or run `MOCK_ROLE=admin npm run dev:mock` for sample data) and check at 1440 px and 390 px.

- [ ] Text is easy to read everywhere: body and form text are 16 px, nothing looks tiny, and no label is cut off
- [ ] Admin sidebar: the current page is highlighted, groups are labelled, and under 1024 px the menu button opens a drawer that closes when you pick a page or press Escape
- [ ] Dashboard: six stat cards, the date range switch (7, 30, 90 days) changes the figures and chart, hovering a bar shows its day and amount, and the stat cards for To fulfil, Enquiries and Subscribers open their pages
- [ ] Orders: search by order number, name, email or phone; filter by status (counts shown); open a row to see the address, items, status, courier and tracking; "Clear filters" appears when nothing matches
- [ ] Enquiries and Products: the same search and filter bar, a loading skeleton, and an empty state with a button
- [ ] Coupons: each code shows Active, Disabled, Expired or Used up; the Type dropdown shows its full text
- [ ] 390 px: no admin page scrolls sideways (except the tab strip in Site content). Orders show order number, customer name, total and status; Products show the name with category, price and stock under it, and the Edit and delete buttons stay on screen
- [ ] Buttons that save or pay show a spinner and cannot be pressed twice (Account "Save changes", Checkout "Pay", Sign in)
- [ ] Account page: avatar and email card, Orders & tracking, Change password and Sign out rows. Orders page: a status badge per order and the courier line when a tracking number exists
- [ ] Order success page shows a spinner (not a tick) until the payment is confirmed


## Staff sign-in messages

- [ ] `/staff-login` with a wrong password says "Email or password is incorrect."; with an unconfirmed email it says "Confirm your email first."; five wrong tries lock the form for a minute
- [ ] A customer account on `/staff-login` is told its role ("…is a customer account (role: customer), not staff") and is signed out; opening `/admin` while signed in as a customer shows "Access denied" with the email and role
- [ ] An account with no `profiles` row shows "…has no profile record" on `/staff-login` and "Account not set up" on `/admin`, never an endless spinner. The SQL in the README "Can't sign in?" section repairs it
- [ ] An admin account goes straight to `/admin` (Dashboard)
