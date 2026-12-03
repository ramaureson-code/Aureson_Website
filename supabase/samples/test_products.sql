-- TEST DATA: 14 products with sizes, colours and stock, so the shop, product pages and every Admin screen have something to show.
-- NOT a migration. Paste into Supabase -> SQL Editor and click Run. Safe to run twice (it skips rows that already exist).
-- Every slug starts with "test-" so they are easy to find and remove (see the last lines of this file).
-- Prices, GSM and stock are made up. There are no photos: the store draws a coloured T-shirt until you upload real
-- pictures in Admin -> Products. It also covers the odd cases on purpose:
--   * one product made to order (min 30), one sold out, one hidden, one with a single size out of stock,
--   * low stock (shows in the Admin overview), a percentage discount, bulk-quantity discounts, and "new arrival".

insert into public.products
  (slug, name, description, category_id, fabric, gsm, sleeve, price, mrp, weight_grams, min_order_qty, made_to_order,
   is_active, is_featured, new_arrival, discount_percent, bulk_tiers, offers, highlights, details, care_instructions)
select v.slug, v.name, v.description, (select id from public.categories where slug = v.cat),
       v.fabric, v.gsm, v.sleeve, v.price, v.mrp, v.weight, v.min_qty, v.mto,
       v.active, v.featured, v.is_new, v.disc, v.tiers::jsonb, v.offers, v.highlights, v.details::jsonb,
       'Machine wash cold, inside out. Do not bleach. Dry in shade. Warm iron on the reverse.'
from (values
 ('test-classic-round-neck-tee', 'Classic Round Neck T-Shirt', 'Everyday round neck tee in soft combed cotton. Holds its shape and colour after repeated washes.',
   'round-neck', 'Combed Cotton', 180, 'Half sleeve', 299, 399, 200, 1, false, true, true, true, 0,
   '[]', array[]::text[], array['100% combed cotton','Pre-shrunk','Ribbed neck that keeps its shape'],
   '{"Fit":"Regular","Neck":"Round neck","Pattern":"Solid"}'),
 ('test-comfort-fit-tee', 'Comfort Fit Cotton Tee', 'A relaxed, roomier cut for all-day wear. Soft on skin, easy to layer.',
   'comfort-tees', 'Cotton', 200, 'Half sleeve', 349, 449, 220, 1, false, true, false, false, 10,
   '[]', array['10% off'], array['Relaxed fit','Breathable cotton knit','Tag-free neck'],
   '{"Fit":"Relaxed","Neck":"Round neck","Pattern":"Solid"}'),
 ('test-oversize-drop-shoulder-tee', 'Oversize Drop-Shoulder Tee', 'Heavy 240 GSM cotton with a dropped shoulder and boxy body. Street-style look.',
   'oversize', 'Heavy Cotton', 240, 'Half sleeve', 549, 699, 280, 1, false, true, true, true, 0,
   '[]', array[]::text[], array['240 GSM heavyweight','Drop shoulder','Boxy oversized fit'],
   '{"Fit":"Oversized","Neck":"Round neck","Pattern":"Solid"}'),
 ('test-pique-polo', 'Premium Pique Polo', 'Structured collar and a two-button placket on a durable pique knit. Good for uniforms and teams.',
   'polos', 'Cotton Pique', 220, 'Half sleeve', 449, 599, 260, 1, false, true, true, false, 0,
   '[{"min_qty":30,"percent":8},{"min_qty":100,"percent":15}]', array['Bulk price: 8% off from 30 pcs, 15% off from 100 pcs'],
   array['Pique knit','Reinforced collar','Embroidery-friendly'],
   '{"Fit":"Regular","Collar":"Polo collar","Pattern":"Solid"}'),
 ('test-dryfit-polo', 'Dry-fit Sports Polo', 'Moisture-wicking polyester polo that dries quickly. Light enough for the gym or the field.',
   'dryfit-polos', 'Polyester', 170, 'Half sleeve', 499, 649, 200, 1, false, true, false, false, 0,
   '[{"min_qty":30,"percent":10}]', array[]::text[], array['Quick-dry','Moisture wicking','UV-resistant'],
   '{"Fit":"Athletic","Collar":"Polo collar","Pattern":"Solid"}'),
 ('test-active-dryfit-tee', 'Active Dry-fit Tee', 'Lightweight performance tee with a soft hand-feel. Made for running and training.',
   'active', 'Polyester', 160, 'Half sleeve', 349, 449, 170, 1, false, true, true, false, 0,
   '[]', array[]::text[], array['Breathable mesh feel','Anti-odour finish','Flatlock seams'],
   '{"Fit":"Athletic","Neck":"Round neck","Pattern":"Solid"}'),
 ('test-gym-tank-top', 'Gym Tank Top', 'Sleeveless tank with deep armholes and a soft cotton blend. Almost sold out on purpose, to test the "Only N left" label and the low-stock alerts.',
   'tank-tops', 'Cotton Blend', 170, 'Sleeveless', 249, 329, 150, 1, false, true, false, false, 0,
   '[]', array[]::text[], array['Deep armholes','Soft cotton blend'],
   '{"Fit":"Slim","Neck":"Round neck","Pattern":"Solid"}'),
 ('test-fleece-hoodie', 'Fleece Hoodie', 'Brushed fleece inside, kangaroo pocket, drawcord hood. Warm without being bulky.',
   'hoodies', 'Cotton Fleece', 320, 'Full sleeve', 899, 1199, 550, 1, false, true, true, false, 0,
   '[]', array[]::text[], array['320 GSM brushed fleece','Kangaroo pocket','Ribbed cuffs and hem'],
   '{"Fit":"Regular","Hood":"Drawcord hood","Pattern":"Solid"}'),
 ('test-zip-jacket', 'Zip-up Track Jacket', 'Full-zip track jacket with side pockets and a stand collar. Discount applied on purpose.',
   'jackets', 'Poly Cotton', 280, 'Full sleeve', 1299, 1699, 600, 1, false, true, false, true, 15,
   '[]', array['15% off'], array['Full zip','Two zip pockets','Stand collar'],
   '{"Fit":"Regular","Closure":"Zip","Pattern":"Solid"}'),
 ('test-gym-shorts', 'Gym Shorts', 'Lightweight shorts with an elastic waist, drawcord and zip pocket.',
   'gym-shorts', 'Polyester', 150, 'NA', 399, 499, 180, 1, false, true, false, false, 0,
   '[{"min_qty":30,"percent":10}]', array[]::text[], array['Elastic waist with drawcord','Zip pocket','Quick-dry'],
   '{"Fit":"Regular","Length":"Above knee"}'),
 ('test-track-pants', 'Everyday Track Pants', 'Straight-leg track pants with a soft interlock knit. Comfortable for travel and home.',
   'tracks', 'Cotton Interlock', 220, 'NA', 699, 899, 380, 1, false, true, false, false, 0,
   '[]', array[]::text[], array['Elastic waist','Two side pockets','Soft interlock knit'],
   '{"Fit":"Regular","Length":"Full length"}'),
 ('test-custom-team-jersey', 'Custom Team Jersey (made to order)', 'Your team name, numbers and logo, printed or embroidered. Made to order, minimum 30 pieces.',
   'active', 'Polyester', 160, 'Half sleeve', 399, 499, 190, 30, true, true, true, false, 0,
   '[{"min_qty":50,"percent":8},{"min_qty":100,"percent":15}]', array['Made to order, minimum 30 pieces'],
   array['Custom name and number','Printing or embroidery','Team colours'],
   '{"Fit":"Athletic","Neck":"Round neck","Pattern":"Custom"}'),
 ('test-sold-out-vest', 'Gym Vest', 'Out of stock on purpose, to test the Sold out label in the shop and in Admin.',
   'sleeveless', 'Cotton', 160, 'Sleeveless', 229, 299, 140, 1, false, true, false, false, 0,
   '[]', array[]::text[], array['Soft cotton','Ribbed neck and armholes'],
   '{"Fit":"Slim","Pattern":"Solid"}'),
 ('test-hidden-stringer', 'Stringer Vest (hidden)', 'Switched off on purpose: it should show in Admin as Hidden and never in the shop.',
   'stringers', 'Cotton', 150, 'Sleeveless', 199, 279, 130, 1, false, false, false, false, 0,
   '[]', array[]::text[], array['Hidden test product'],
   '{"Fit":"Slim","Pattern":"Solid"}')
) as v(slug, name, description, cat, fabric, gsm, sleeve, price, mrp, weight, min_qty, mto,
       active, featured, is_new, disc, tiers, offers, highlights, details)
on conflict (slug) do nothing;

-- Sizes x colours for each product, with stock per variant. Colour names match the store's swatches.
insert into public.product_variants (product_id, size, color, sku, stock)
select p.id, s.size, c.color,
       'TEST-' || v.code || '-' || s.size || '-' || upper(regexp_replace(c.color, '[^A-Za-z]', '', 'g')),
       v.stock
from (values
 ('test-classic-round-neck-tee',     'RNT',  array['S','M','L','XL','XXL'], array['Black','White','Navy','Red'],            40),
 ('test-comfort-fit-tee',            'CFT',  array['S','M','L','XL','XXL'], array['White','Navy','Melange Grey'],           30),
 ('test-oversize-drop-shoulder-tee', 'OSD',  array['S','M','L','XL'],       array['Black','White','Melange Grey'],          25),
 ('test-pique-polo',                 'PQP',  array['S','M','L','XL','XXL'], array['Navy','Royal Blue','Maroon','White'],    35),
 ('test-dryfit-polo',                'DFP',  array['S','M','L','XL'],       array['Black','Navy','Red'],                    30),
 ('test-active-dryfit-tee',          'ADT',  array['S','M','L','XL'],       array['Black','Orange','Sky Blue'],             30),
 ('test-gym-tank-top',               'GTT',  array['S','M','L','XL'],       array['Black','Red'],                            1),
 ('test-fleece-hoodie',              'HOOD', array['S','M','L','XL'],       array['Black','Navy','Maroon'],                 20),
 ('test-zip-jacket',                 'ZJK',  array['M','L','XL'],           array['Black','Navy'],                          15),
 ('test-gym-shorts',                 'GSH',  array['S','M','L','XL'],       array['Black','Navy','Red'],                    25),
 ('test-track-pants',                'TRK',  array['S','M','L','XL','XXL'], array['Black','Navy','Melange Grey'],           25),
 ('test-custom-team-jersey',         'JRS',  array['S','M','L','XL'],       array['Red','Royal Blue','Bottle Green','Yellow'], 0),
 ('test-sold-out-vest',              'VST',  array['S','M','L','XL'],       array['Black','White'],                          0),
 ('test-hidden-stringer',            'STR',  array['S','M','L'],            array['Black'],                                 10)
) as v(slug, code, sizes, colors, stock)
join public.products p on p.slug = v.slug
cross join lateral unnest(v.sizes) as s(size)
cross join lateral unnest(v.colors) as c(color)
on conflict do nothing;

-- Only the products flagged "new arrival" should read as new: the rest were "added" three months ago.
update public.products set created_at = now() - interval '90 days' where slug like 'test-%' and not new_arrival;

-- A few odd cases so the stock labels have something to show.
update public.product_variants set stock = 0 where sku = 'TEST-HOOD-XL-BLACK';        -- one size out on a product that is otherwise in stock
update public.product_variants set stock = 3 where sku in ('TEST-RNT-XXL-RED', 'TEST-PQP-S-MAROON');  -- low stock (under 5)

-- Check: should show 14 products, 13 of them visible in the shop (the hidden one is not), and 171 variants.
select count(*) as products, count(*) filter (where is_active) as visible,
       (select count(*) from public.product_variants v join public.products p on p.id = v.product_id where p.slug like 'test-%') as variants
from public.products where slug like 'test-%';

-- TO REMOVE ALL THE TEST DATA LATER, run this (variants go with their products):
--   delete from public.products where slug like 'test-%';
-- If a test order was placed against one of them the delete is refused: switch those products off in Admin -> Products instead.
