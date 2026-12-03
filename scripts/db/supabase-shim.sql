-- Minimal stand-in for the parts of a Supabase project that our migrations depend on.
-- Used ONLY by scripts/test-db.ts (PGlite). Never run this on a real Supabase project.
--
-- It mirrors the things that matter for security tests:
--   * the anon / authenticated / service_role roles (service_role bypasses RLS, but still needs table GRANTs)
--   * Supabase's default privileges on objects the migrations create in `public`. Two generations exist, and
--     scripts/test-db.ts runs with either (SHIM_DEFAULTS):
--       secure (default): newer projects. Tables give the API roles only TRUNCATE/REFERENCES/TRIGGER, no
--                         SELECT/INSERT/UPDATE/DELETE, and functions are not executable by PUBLIC. A migration
--                         that forgets a GRANT fails the tests, as it would fail on such a project.
--       legacy:           older projects. Everything is granted to all three roles, so a migration that forgets a
--                         REVOKE is caught by the tests exactly as it would be exposed in production.
--     test-db.ts swaps the placeholder line after the GRANT below for one of the two blocks.
--   * auth.users, auth.uid() (reads the JWT `sub` claim the same way PostgREST sets it)
--   * storage.buckets / storage.objects / storage.foldername()

create extension if not exists pgcrypto;

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

grant usage on schema public to anon, authenticated, service_role;
__DEFAULTS__

-- ---------- auth ----------
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- ---------- storage ----------
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null default false,
  file_size_limit bigint, allowed_mime_types text[], created_at timestamptz not null default now()
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text not null, owner uuid, metadata jsonb,
  created_at timestamptz not null default now()
);
alter table storage.objects enable row level security;
grant select on storage.buckets to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1) - 1, 0)]
$$;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;
