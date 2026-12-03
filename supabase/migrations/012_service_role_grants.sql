-- 012: explicit table privileges for the server role (service_role). Run ONCE, after 011. Safe to re-run.
--
-- Newer Supabase projects are "secure by default": tables created by migrations are NOT granted to the API roles.
-- The browser roles (anon, authenticated) already receive exactly what they need from earlier migrations, but the
-- Netlify functions use the service-role key, and on such a project they could read and write nothing
-- ("permission denied for table ..."): no checkout, no payment confirmation, no enquiries.
-- service_role bypasses row-level security and only ever runs on the server, so it gets full access to the app's
-- tables. Older projects already had these grants by default; granting again changes nothing there.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tables and sequences that later migrations create get the same, whatever the project's defaults are.
alter default privileges for role postgres in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public grant usage, select on sequences to service_role;
