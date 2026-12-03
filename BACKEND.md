# Aureson backend

How the server side works: what runs where, how an order moves, and the rules for stock, coupons, invoices and security.
Setup steps are in `README.md`; the go-live checks are in `TESTING.md`.

## 1. Shape

```
Browser (React, anon key)
  ├── reads the catalogue, content, own orders ─────────────► Supabase (Postgres + row-level security)
  ├── admin pages write content, products, order status ────► Supabase (allowed only when is_admin())
  └── money, email, uploads ──► Netlify Functions (service role) ──► Supabase, Razorpay, Resend
Razorpay ── webhook ──────────► Netlify Functions
Netlify scheduler (every 15 min) ──► housekeeping
```

- The browser only ever holds the **anon key**. Row-level security decides what it can read and write.
- Functions use the **service-role key** (never in a `VITE_` variable). Money changes go through SQL functions that lock rows, so concurrent requests cannot double-spend stock or coupons.
- The database is the single source of truth for prices, stock, coupons and invoice numbers. Browser numbers are previews only.

## 2. Endpoints

All under `/.netlify/functions/`. Errors are always `{ "error": "<message for the customer>" }`. Internal details go only to the function log.

| Endpoint | Method | Caller | What it does |
|---|---|---|---|
| `create-razorpay-order` | POST | signed-in customer | Prices the cart from the database, then `create_online_order` (order + items + 30-min stock and coupon hold, one transaction), then the Razorpay order. 409 if stock or the coupon ran out |
| `verify-payment` | POST | signed-in customer | Checks the Checkout signature, re-fetches the payment from Razorpay, confirms it. 202 `pending` if not captured yet or Razorpay is unreachable |
| `razorpay-webhook` | POST | Razorpay (signed) | `payment.captured`, `order.paid` → confirm; `payment.failed` → record reason. Repeated event ids are ignored. 500 only for retryable problems |
| `validate-coupon` | POST | signed-in customer | Checkout preview: prices, coupon, shipping. Counts no use |
| `admin-create-order` | POST | admin | Manual order (cash, UPI, bank, COD, other). Paid → stock taken + invoice; Awaiting payment → neither |
| `notify-order-status` | POST | admin | Emails the customer for processing / shipped / delivered / cancelled / refunded |
| `send-newsletter` | POST | admin | Test send, or up to 1,000 confirmed subscribers. Logged before sending; same subject twice in 10 min refused |
| `enquiry-upload-url` | POST | anyone (10/hour per connection) | Signed upload URLs for up to 5 design files (JPG, PNG, WebP, PDF, 10 MB) |
| `submit-enquiry` | POST | anyone, sign-in optional | Saves custom / bulk / contact enquiries, attaches uploaded files, emails sales. 5/hour per phone, 20/hour per connection |
| `subscribe` | POST | anyone (10/hour per connection) | Newsletter sign-up, double opt-in |
| `newsletter-link` | GET, POST | link in an email | Confirm or unsubscribe (signed link). POST is one-click unsubscribe from the mail app |
| `instagram-feed` | GET | anyone | Instagram posts, or an empty list without a token. Cached 1 h |
| `sitemap` | GET | anyone | `/sitemap.xml`. Cached 1 h |
| `robots` | GET | anyone | `/robots.txt` |
| `housekeeping` | scheduled | Netlify, every 15 min | Settles stale unpaid orders, deletes unattached enquiry files, purges old logs (section 6) |

Shared code: `_lib.ts` (request handling, validation, auth, rate limits), `_razorpay.ts` (Razorpay API, signatures, `confirmPayment`), `_mail.ts` (Resend), `_pricing.ts` (cart pricing).

## 3. Order lifecycle

```
            checkout ─► pending_payment ──(2 h unpaid, Razorpay confirms no payment)──► expired
                            │                                                           │
     payment confirmed      │                                      payment arrives late │
 (browser, webhook or job)  ▼                                                           ▼
                           paid ◄───────────────────────────────────────────────── reinstated
                            │
                            ▼
             processing ─► shipped ─► delivered            (Admin → Orders)

 Admin can set cancelled or refunded at any point.
```

| Event | Stock | Invoice number |
|---|---|---|
| Checkout | Held for 30 minutes, not taken | none |
| First move to paid / processing / shipped / delivered | Taken | issued |
| Cancelled, refunded or expired after stock was taken | Exactly what the order took goes back | kept |
| Expired before payment | Hold released | none |

All of this is enforced by two triggers on `orders` (`orders_apply_stock`, then `orders_invoice`), whatever changed the status: payment confirmation, Admin → Orders, a manual order, or the expiry job. Stock is taken in one place (`apply_order_stock`) and given back in one place (`restore_order_stock`).

- **Online orders are never refused at payment.** The customer has already paid. If stock ran out in between (only possible after an expired hold), stock goes to 0 and the order gets a `[stock]` note.
- **Manual orders are refused when stock is short**, with the number available. The admin fixes stock first. A refused manual order uses up no invoice number.
- **Money for a cancelled or refunded order** is recorded on the payment. The order stays cancelled and gets a `[payment]` note, and sales gets an "[Action needed]" email to refund or reinstate it.
- Notes the system adds to `admin_note` start with `[stock]`, `[coupon]` or `[payment]`.

**Payment records (migration 011).** Each Razorpay order has one `payments` row. It records the method (`upi`, `card`, `netbanking`, `wallet`, `emi`, `paylater`, as reported by Razorpay), when it was confirmed (`paid_at`), and the latest failure reason if attempts failed. A failed attempt never overwrites a paid payment. Customers can read their own rows through row-level security and admins can read all of them; the storefront does not display these details yet (see them in Supabase or the Razorpay dashboard).

## 4. Coupons

1. **Applied** (`validate-coupon`): code, active, expiry, minimum order, and uses (paid uses plus uses held by other people's unpaid checkouts).
2. **Held** (`create_online_order`): checked again under a row lock on the coupon. Two checkouts cannot both take the last use.
3. **Counted** (`mark_payment_paid`): under the same lock. If a customer's hold expired, someone else used the last use, and the first customer then paid anyway, the discount is honoured and the order gets a `[coupon]` note. The admin decides what to do.

## 5. Security

- **Row-level security** on every table. Customers read only their own orders, items and payments. Nobody can insert orders or payments from the browser. Coupons, webhook logs, holds, rate limits, upload tickets and subscribers are invisible to customers.
- **Admin writes from the browser** are allowed by RLS only when `is_admin()` is true. On `orders`, admins can change only `status`, `courier`, `tracking_number` and `admin_note`. To correct an amount, cancel the order and record a new manual one.
- **Roles:** only an admin, or SQL run in the dashboard, can change `profiles.role` (trigger `prevent_role_change`).
- **SQL functions** that run with owner rights are closed to the browser roles. A database test fails if one is left open.
- **Payments:** the Checkout signature and the webhook signature (over the raw body) are both checked. Every payment is re-fetched from Razorpay before an order is marked paid by the browser path.
- **Uploads:** visitors cannot write to `enquiry-uploads` directly. They get one-time signed URLs from `enquiry-upload-url`, and `submit-enquiry` accepts only those paths. No SVG. Admins open files through 5-minute signed links.
- **Rate limits** live in `rate_limits` (fixed windows). IPs and keys are stored hashed. If the limiter itself fails, requests are allowed, so a fault never blocks customers.
- **Secrets** (service key, Razorpay secret and webhook secret, `NEWSLETTER_SECRET`, Resend key) live only in Netlify's environment, never in `VITE_` variables or in code.
- **Table grants are explicit.** New Supabase projects no longer give the API roles access to new tables, so every grant the app needs is written in a migration: the browser roles get exactly what their pages use (002, 006, 007, 010), and the server role gets full access (012). Nothing depends on a project's defaults. A new table needs its own grants and row-level security in the migration that creates it.

## 6. Scheduled job: `housekeeping`

Every 15 minutes (set in `netlify.toml`, published deploy only):

1. Takes up to 25 **online** orders still `pending_payment` 2 hours after checkout and asks Razorpay about each one. A captured payment is confirmed (a missed webhook: the customer still gets their emails). An authorized payment under a day old is left for auto-capture. Anything else is marked `expired`. If Razorpay can't be reached, nothing is expired.
2. Deletes enquiry files never attached to an enquiry (or whose enquiry was deleted), after a day.
3. Purges rate-limit rows older than a day, leftover stock holds, and processed webhook logs older than 90 days.

Each run logs one JSON line, for example `housekeeping {"confirmed":0,"expired":3,...}`. Manual orders are never expired.

## 7. Tests

| Command | What it checks |
|---|---|
| `npm run test:logic` | Pricing, discounts, coupons, shipping, GST, invoice words, shop filters, pincode rules |
| `npm run test:functions` | Every endpoint's method check, auth gate, input validation and signature checks; error responses hide internal details. No network |
| `npm run test:db` | Applies every migration to Postgres (PGlite) with a Supabase stand-in (`scripts/db/supabase-shim.sql`), then checks holds, payments, late payments, coupons, invoices, manual orders, rate limits, table and function permissions, and row-level security as anon, customer, admin and the server role. Imitates a new ("secure by default") Supabase project |
| `npm run test:db:legacy` | The same, imitating an older project, where every table is granted to the API roles by default (catches a missing REVOKE) |
| `npm test` | All of the above (38 + 15 + 34 + 34 checks). The database suites need about 1 GB of free memory |
| `npm run dev:mock` | Not a test: runs the site against a local mock of Supabase with sample data, for UI work without a project |

The stand-in mirrors Supabase's roles and default grants, but it is not Supabase. The `TESTING.md` checks on the real project are still required.

## 8. Operations

- **Migrations** are plain SQL files, run once each, in order (README section 2). `npm run db:migrate` (with `DATABASE_URL` set) applies the pending ones and records each in `supabase_migrations.schema_migrations`; `-- --status` only lists them. The Supabase CLI reads the same table, so either tool can be used. To use the CLI (it takes the number before the underscore as the version; check with `migration list` before pushing):
  ```bash
  npx supabase init                                   # adds supabase/config.toml, keeps migrations/
  npx supabase link --project-ref <project-ref>
  npx supabase migration list                         # compare local and remote
  npx supabase migration repair --status applied 001 002 003 004 006 007 008   # list whichever files already ran by hand
  npx supabase db push
  ```
- **Logs:** Netlify → Functions → each function's log (errors, the housekeeping report); Razorpay → Webhooks (deliveries); Supabase → Logs (database errors).
- **Alerts:** "[Action needed]" emails go to `MAIL_TO_SALES` for money on a cancelled order and for amount mismatches. Nothing watches for function errors or downtime. Decide whether someone reads the logs daily, or add an uptime or log alert.
- **Supabase plan limits:** the Free plan caps uploads at 50 MB per file, but `site-media` allows 100 MB. On Free, keep videos under 50 MB or lower the bucket limit.
- **Node:** 22 on Netlify (`netlify.toml`). Node 20 reached end of life in April 2026.
- **Packages:** `npm audit` reports issues only in `vite` (development server) and `react-router` (an open redirect that this app's login redirect does not expose). Both fixes are major upgrades (Vite 8, React Router 7). Plan them as a frontend task.

## 9. Decisions taken in this version

| Topic | Decision | To change it |
|---|---|---|
| Coupon max uses | Refused before payment using holds. A late payment that passes the limit is honoured and flagged | `create_online_order`, `mark_payment_paid` (migration 010) |
| Manual orders awaiting payment | Take no stock and get no invoice until set to Paid (as `TESTING.md` already expected) | `create_manual_order` |
| Admins editing amounts | Not allowed from the browser | the `grant update (...)` line in migration 010 |
| Unpaid online orders | Expired after 2 hours, after checking Razorpay | `EXPIRE_AFTER_MINUTES` in `housekeeping.ts` |
| Money for cancelled orders | Recorded and flagged; never refunded automatically | `mark_payment_paid` |
| Enquiry files | No SVG; 10 MB each; up to 5; unattached files deleted after a day | `enquiry-upload-url.ts`, migration 010, `housekeeping.ts` |
| Demo products | Moved out of migrations to `supabase/samples/` so a migration tool cannot load them into the live store | |

## 10. Open decisions (for the owner)

- **Refunds:** refunds are made in the Razorpay dashboard, and refund events are not received. Setting an order to Refunded in Admin puts its stock back. Build an in-app refund, or keep this manual process?
- **Files of deleted products and banners** stay in storage. Storage is cheap; cleaning up safely means checking every place a URL can be used.
- **Backups** depend on the Supabase plan. Confirm the plan, or schedule exports.
- **Account deletion:** customers cannot delete their account (orders keep a link to it). Decide how deletion requests are handled and say so in the privacy policy.
- **Admin sign-in:** consider turning on multi-factor sign-in in Supabase for admin accounts.
- **Auth emails** come from Supabase, not Resend. Set up custom SMTP if they should come from the business domain.
- **Newsletter above 1,000 subscribers** needs sending in parts, or a background function.
- **Admin COD option** and **per-product share previews:** unchanged from the handoff.
