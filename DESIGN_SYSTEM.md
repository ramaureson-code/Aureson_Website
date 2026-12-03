# Aureson Apparels: design system

This file records the design tokens the site already uses, so every page is built from the same values. It describes the current look; it does not change it. The source of truth is `tailwind.config.js` and `src/index.css`.

## Colour

Pastel light theme. Text is always the ink tones; red is reserved for actions and accents.

| Role | Token | Value |
| --- | --- | --- |
| Primary action, accent | `brand-500` (hover `brand-600`) | `#e5232d` (`#c91a24`) |
| Brand tints | `brand-50` to `brand-900` | `#fff1f1` to `#5e0b11` |
| Text | `ink` (default), `ink-700` to `ink-400` | `#1d2126`, `#2a3036`, `#3b424a`, `#4f5862`, `#6b7480` |
| Page ground | `pearl` (`bg-pearl`) | `#fdfaf6` |
| Soft surfaces | `cement-50` to `cement-500` | `#fffdfb` to `#d6c3b1` |
| Section tints | `mint`, `peach`, `lilac`, `sky`, `butter` (50 to 300) | pale tints of each hue |
| Page background texture | `body` radial gradients | grey, plus a faint red glow (set in `index.css`) |

Contrast: all running text uses `ink` or `ink-500` and above on the pastel surfaces.

## Typography

| Role | Family | Where |
| --- | --- | --- |
| Display and headings | Sora (fallback Inter) | `font-display`, `.h-display` |
| Body and UI | Inter (fallback system-ui) | `font-sans` (default body) |

Both are loaded from Google Fonts in `index.html`, with `display=swap`.

Scale (Tailwind defaults, with one change):

- Type is sized for easy reading. Nothing is below 12px (only chart axis labels use 12px); small caps labels are 13px; secondary text is 14 to 15px; body and form text are 16px.
- Tailwind `text-xs` is 14px (line height 1.35rem) and `text-sm` is 15px (1.5rem), both raised from the defaults in `tailwind.config.js`. Do not add `text-[10px]` or `text-[11px]`.
- Page titles: `text-4xl` on phones, `text-5xl` from `sm`. Hero: `clamp(2.4rem, 6.4vw, 5.6rem)`.
- Section titles: `text-3xl` to `text-4xl`.
- `.h-display` adds bold weight, tight tracking and balanced line wrapping.
- `.eyebrow` is a small uppercase red label with a short rule before it.

## Spacing and layout

- Base unit: Tailwind's 4px scale.
- `.container-x`: centred, `max-w-7xl`, horizontal padding 16px, 24px from `sm`, 32px from `lg`.
- `.section`: vertical padding 56px, 96px from `sm`.

## Breakpoints

Tailwind defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px. Layouts are checked at 390px (phone) and 1440px (desktop).

## Radius

| Use | Class |
| --- | --- |
| Buttons, chips, pills | `rounded-full` |
| Header bar, small blocks | `rounded-md` |
| Menus, small cards | `rounded-2xl` |
| Product and feature cards | `rounded-3xl` (`.gloss-card`) |
| Hero and large panels | `rounded-[2rem]` to `rounded-[2.5rem]` |

## Shadows and depth

- `shadow-lift`: `0 22px 40px -24px rgba(31,36,48,.4)`. Used on hover.
- `shadow-gloss` and `shadow-red`: `none`. The pastel theme uses borders and tints instead.
- `.glass`: pale gradient, soft blur, 1px border. Used on menus and overlays only.

## Buttons

Base `.btn`: pill shape, 14px semibold, 12px by 24px padding, a press-in scale of 0.96, and a 0.4s ease.

| Variant | Class | Use |
| --- | --- | --- |
| Primary (red) | `.btn btn-primary` | Main action on a screen |
| Ghost (tint) | `.btn btn-ghost` | Secondary action |
| Dark | `.btn btn-dark` | Admin and staff actions |
| Small | add `.btn-sm` | Header and inline actions |

Disabled: 50% opacity, no pointer.

## Inputs

`.field`: rounded 16px field, 1px border, inset shadow. On focus the border turns brand red and a 4px soft red ring appears.

## Cards

- `.gloss-card`: product and feature card. 24px radius, border-only depth, lifts 6px on hover, and a light sheen sweeps across it on hover.
- `.glass`: overlays and menus.

## Focus and hover

- Focus: 2px red outline, 3px offset, on every interactive element (`:focus-visible` in `index.css`).
- Hover on cards: lift and sheen (`.gloss-card`).

## Motion

Easing tokens: `--ease` `cubic-bezier(.22,1,.36,1)` for entrances, `--snap` `cubic-bezier(.76,0,.24,1)` for route changes.

- Page titles and hero words rise in one by one (`SplitWords`).
- Sections fade up as they enter view (`Reveal`, `Stagger`).
- Route changes: a silver curtain with a red leading edge wipes across (`PageChrome`).
- Reduced motion: `MotionConfig reducedMotion="user"` in `main.tsx` removes Framer Motion transforms and keeps opacity. In `index.css` the CSS transition and animation durations drop to near zero under `prefers-reduced-motion: reduce`.

## Images

- Product cards use a fixed 4:5 frame (`aspect-[4/5]`), so the layout does not jump when a photo loads.
- Product photos are shown with `object-cover`.

## Sport theme (the default)

The bold sportswear look. Tokens and overrides are in `src/sport.css` (loaded after `index.css` and before `app-ui.css`, so the admin layer keeps the last word). Switch with `VITE_SITE_THEME=sport|studio|pastel|bento` or `?theme=` on any address.

| Thing | Value |
|---|---|
| Colours | ink `#0d0f12`, page `#f4f3ef`, sand `#ebe7de`, signal red `#e5232d` (`brand-500`), white. One accent only. |
| Headlines | Barlow Condensed 800, uppercase, tight (`--ff-impact`, Tailwind `font-impact`). Applied to `h1`/`h2` and the `.display-*` classes. |
| UI text | Sora for names, prices and labels (`--ff-display`), Inter for reading (`--ff-sans`). Body 16px, nothing under 12px. |
| Buttons | 4px corners, uppercase 14px bold, a little lift on hover. `btn-primary` red, `btn-dark` black, `btn-ghost` outlined, `btn-frost` for dark sections, `btn-light` white. |
| Cards and fields | white, 1px warm border, 8px corners; cards lift 5px and take a black border on hover. |

**Sections.** A dark section is `class="sport-dark"` (text, buttons and fields flip automatically); a red band is `sport-red`; a sand band `sport-sand`. Headlines can be `outline-text` (outlined, transparent fill). The ticker is `<Marquee items=… />`.

**Motion.** Page: smooth scrolling (Lenis), route curtain, scroll-progress bar. Home: hero text rises line by line, the hero photo and the outlined wordmark drift at different speeds as you scroll (`useScroll`), a rotating badge, photo wipes (`ClipReveal`), counters (`CountUp`), staggered cards. Everything respects reduced motion.

**More pieces (phase 2).**
- **TeeDesigner** (`src/components/TeeDesigner.tsx`, on /custom-tshirts): a live SVG shirt. Colour, print position (front chest, front centre, back), name, number, print colour and an optional logo (PNG, JPG or WebP; shown from a local object URL, never uploaded until the form is sent). "Use this design in my enquiry" passes `{ color, placement, notes, files }` to `EnquiryForm` through its `defaults` prop (remounted with a new `key`) and scrolls to the form. It is a guide: the quotation and design preview confirm everything.
- **Lookbook** (`Lookbook.tsx`, on Home and About): two rows of photos sliding in opposite directions. The six photos come from the site-content keys (`hero_image`, `home_edit_image`, `home_brand_image`, `about_image`, `custom_image`, `home_edit_image2`), so Admin edits flow in; each is cropped three ways to fill a wall.
- **ClipReveal** (`motion.tsx`): the photo wipe. **BackToTop**: bottom-left after a long scroll. **Sign-in** pages show a photo beside the form (not the staff login). **FAQ** has a search box. **Contact** leads with three big tiles (WhatsApp, call, email). **Bulk** and **Custom T-shirts** open with a dark hero; every plain fact on them is from the client's own FAQ and About text.
- The hero buttons are magnetic (`Magnetic`): they lean toward a mouse pointer.

**Pitfalls found while building it.**
- `.outline-text` must use `-webkit-text-fill-color: transparent`, not `color: transparent`: the stroke uses `currentColor`, so a transparent colour makes the outline vanish.
- Do not animate a clipped element that is also the one watched for scrolling into view (`whileInView` on an element whose own `clip-path` hides it never fires on phones). `ClipReveal` watches a wrapper and clips an inner element.
- `.uppercase` is switched off globally by the pastel rules in `index.css`; the Sport theme turns it back on.
- Rules for dark sections carry the `:root[data-theme="sport"]` prefix so they out-rank the theme's own `.btn`, `.field` and `.lead` rules.
- Browsers report `innerText` after `text-transform`, so tests must compare labels case-insensitively.

**Pages.** Home (hero, ticker, category tiles, featured products, custom and bulk band with the four steps, layered photos, numbers, new arrivals, services preview, reviews and Instagram when present, quick answers) and Services (`/services`: hero, six services, who we work with, how an order works, the facts buyers ask about). Both read their words and photos from Admin → Site content, and every figure on them comes from the client's own FAQ and About text. Inner pages use the dark `page-hero` band.

## Studio theme (the earlier look)

Matches the client's live site, https://aureson.netlify.app. Tokens are under `:root[data-theme="studio"]` at the end of `src/index.css`.

| Role | Value |
| --- | --- |
| Page ground | `#f7f7f3` (`pearl`) |
| Text | `#252a29` (`ink`), muted `#4b544f` and `#656d68` |
| Accent | brick red `#b33d40` (`brand-500`), hover `#9c3134` |
| Surfaces | sage-greys `#e5e8e1`, `#f1f2ed`, hairlines `#dce1d7` |
| Headings | Manrope 550 to 600, tight tracking (`-0.045em` to `-0.065em`) |
| Text and UI | DM Sans, 16px body and inputs, 15px buttons (14px for small buttons) |
| Buttons | 5px radius, 14px by 22px padding; primary red, dark ink, ghost with a 1px grey border, frosted over photos (`btn-frost`) |
| Inputs | white, 1px border, 4px radius |
| Cards | 8px radius, hairline border, no resting shadow |

Reusable pieces added for it (in `src/index.css`): `kicker` (small red label), `display-xl/lg/md/sm/page` (headlines), `arrow-link`, `frost` (frosted card over a photo), `tag-box`, `micro-caps`, `photo-zoom`. The header, hero and footer are in `src/components/`. The studio look is calm on purpose: no brand intro, page curtain, custom cursor or scroll bar (`CALM` in `src/App.tsx`).

## App UI layer (admin and signed-in pages)

One shared set of building blocks for the admin dashboard and the account pages, so every screen has the same header, panels, tables, badges and filters. Styles are in `src/app-ui.css` (imported right after `index.css`); React pieces are in `src/components/app-ui.tsx`. The storefront keeps the studio look; this layer only adds to it.

| Token | Value |
| --- | --- |
| `--canvas` | `#f2f3ee`, the admin page ground |
| `--surface` / `--surface-muted` | white, and a light sage for table heads and hovers |
| `--line` / `--line-strong` | `#e0e4db` hairlines, `#cbd0c7` for inputs and axes |
| `--elev-1/2/3` | three soft shadows: cards, popovers, dialogs |
| `--ring` | the keyboard focus ring |

Components (`src/components/app-ui.tsx`):

| Component | Use |
| --- | --- |
| `PageHeader` | Page title, one-line description and a right-hand action area. Every admin page starts with it |
| `Panel`, `PanelHead` | The white card, with an optional titled header row |
| `StatCard` | A dashboard figure with label, hint and icon; `primary` makes it the dark highlight card |
| `Badge`, `StatusBadge` | Pill with a dot. `StatusBadge` maps an order or enquiry status to a tone (paid and delivered green, pending amber, processing and shipped blue, cancelled red, expired and refunded grey) |
| `SearchField`, `Segmented` | Search box and the filter control, with counts |
| `EmptyState`, `TableSkeleton` | What to show when a list is empty or still loading |
| `Feedback` | The inline "Saved ✓" or error message (`Saved` in `AdminKit` re-exports it) |

CSS classes for the rest: `.tbl` and `.tbl-wrap` (tables; scroll sideways only when they must), `.toolbar`, `.result-count`, `.list-link` (account menu rows), `.avatar`, `.skel` (loading shimmer), `.ui-enter` (page fade-in), and `.btn[aria-busy="true"]` (a button that shows a spinner while it works).

Admin shell (`src/pages/admin/AdminLayout.tsx`): a 16rem sidebar with grouped links (Overview; Sales; Catalogue; Website; Customers; System), a top bar with breadcrumb, View store, avatar and Sign out, and a slide-in drawer under 1024px. The root element has `data-surface="admin"`, which restyles the older `.glass`, `.field`, `.btn`, `.chip` and plain `<table>` markup inside the admin without editing each page.

Rules of thumb:

- Tables show the key columns on a phone and fold the rest into a sub-line under the name (`hidden sm:table-cell` on the extra columns, a small `sm:hidden` line in the first cell). Rows open or edit from the name, not only from a far-right button.
- A table fits a 390px screen with no sideways scroll, except the Content tab strip, which scrolls on purpose.
- The studio `.field` rule has specificity 0,3,0, so an admin override of an input style needs the `:root [data-surface="admin"]` prefix to win.
- Motion respects `prefers-reduced-motion`.

## Shop UI (cards, Quick view, mini cart)

- **ProductCard** (`src/components/ProductCard.tsx`): one card for the shop, the Home rows and the rails. Media on top (photo, or a drawing on a soft studio background), details below, colour dots last (pinned to the bottom so cards in a row line up). Corner badges stack at the top-left; only exceptions are shown (see `availability()`). The heart is top-right. No 3D and no flip on cards: they built a WebGL model per card and looked like a toy before photos existed. 3D and 360° live on the product page.
- **Quick view** (`QuickView.tsx`): a dialog (a bottom sheet on phones). It is rendered into `document.body` so a card's scroll-in animation can never become its containing block. Focus is trapped, Escape closes, the page behind is locked.
- **Mini cart** (`CartDrawer.tsx`): opened by `add()` or the header bag (`useCart().openDrawer`). The "next bulk discount" hint comes from `nextBulkTier()` in `shared/pricing.ts` (tested in `scripts/test-logic.ts`).
- **Toast** (`Toast.tsx`): `useToast().show('text', 'ok' | 'wish')`. One live region, newest three, 2.6 s each.
- **Header**: 76 px (100 px on desktop) at the top, 60 px (72 px) once scrolled; thresholds 56 px down and 8 px up so it cannot flicker.
- Rules: nothing under 12 px, touch targets 40 px or more, every animation has a `motion-reduce` or `prefers-reduced-motion` fallback, and the layer must not add a heavy library (the 3D library is already the largest file).

## Themes

Two looks use the same pages, copy, routes and logic. Only tokens and surfaces change.

- **Fresh Pastel** (default, the approved look). Tokens are defined on `:root` in `src/index.css`.
- **Bento** (Apple Keynote-inspired alternative). Tokens are redefined under `:root[data-theme="bento"]` in the Bento block at the end of `src/index.css`.

Choosing the look:

- `VITE_SITE_THEME=sport|studio|pastel|bento` at build time (default `sport`). Read in `src/lib/theme.ts`.
- `?theme=pastel` or `?theme=bento` in the URL overrides it for one visit, for review.

Reverting to Fresh Pastel: set `VITE_SITE_THEME=pastel` and redeploy. To remove Bento completely, delete the Bento block (everything from the `BENTO THEME` comment to the end of the file). The Bento rules only match under `data-theme="bento"`, so they do nothing under Fresh Pastel.

Bento rules:

- Palette: red `#E31E26` (actions, accents), ink `#050808` (text, the one black tile), ground `#F5F5F7`, tiles `#FFFFFF`, grey `#8A8A90`. Tints are neutral greys; no gradients, no glass, no blur.
- Contrast: `#8A8A90` on `#F5F5F7` is below WCAG AA for body text (about 3.3:1). It is used only for field borders and large text. Body secondary text uses `#4B5254` or darker. Small red text uses `#C4171E`.
- Type: Geist for text and headings, Geist Mono for small uppercase labels. No Inter, Space Grotesk or Instrument Serif in this theme.
- Shape: tiles 28px radius, header and glass 20px, buttons pill-shaped. Sections are white tiles on the grey ground; the home hero is one white text tile beside one black product tile.
- Motion: tiles rise in on scroll (opacity and transform only). Reduced-motion turns all of it off.

